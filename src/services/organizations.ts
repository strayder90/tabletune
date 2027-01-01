import {collection, doc, getCountFromServer, query, serverTimestamp, updateDoc, where} from 'firebase/firestore';
import type {DocumentData, DocumentReference, UpdateData} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {deleteOrganizationWithContents} from '@/services/cascadeDelete';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {mapToFirestoreServiceError} from '@/services/errors';
import {watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';
import {confirmWrite, withTimeLimit} from '@/services/timedReads';
import type {Watch} from '@/services/liveReads';
import {extendedTrialDays} from '@/utils/organizationAccess';
import type {BillingPeriod, Organization, PlanId, RequestPlanInput, UpdateOrganizationInput} from '@/types/firestore';

const COLLECTION_NAME = 'organizations' as const;
const LIST_FAILED = 'Failed to get the organizations';

function orgDocRef(orgId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, orgId);
}

/** Every write has a time limit: without a connection Firestore never settles it, and a window would wait forever. */
async function save(orgId: string, changes: UpdateData<DocumentData>, errorContext: string): Promise<void> {
    try {
        await confirmWrite(updateDoc(orgDocRef(orgId), {...changes, updatedAt: serverTimestamp()}));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, errorContext);
    }
}

/**
 * Retrieves a single organization document by ID.
 *
 * Returns the organization data, or `null` if the document does not exist.
 */
export async function getOrganization(orgId: string): Promise<Organization | null> {
    return readFormattedDocument<Organization>(() => orgDocRef(orgId), `Failed to get organization ${orgId}`);
}

/** Follows what `getOrganization` reads. */
export function watchOrganization(orgId: string): Watch<Organization | null> {
    return watchFormattedDocument<Organization>(() => orgDocRef(orgId), `Failed to follow organization ${orgId}`);
}

/** Every customer. Only for the admin of TableTune; the rules refuse anybody else. */
export async function getOrganizations(): Promise<Organization[]> {
    return readFormattedDocuments<Organization>(() => collection(db, COLLECTION_NAME), LIST_FAILED);
}

export const watchOrganizations = watchFormattedDocuments<Organization>(() => collection(db, COLLECTION_NAME), LIST_FAILED);

/**
 * Updates an existing organization document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateOrganization(orgId: string, data: UpdateOrganizationInput): Promise<void> {
    await save(orgId, {...data}, `Failed to update organization ${orgId}`);
}

/** The free days begin now. The rules allow this only to the main owner, and only once. */
export async function startTrial(orgId: string): Promise<void> {
    await save(orgId, {trialStartedAt: serverTimestamp()}, `Failed to start the trial of organization ${orgId}`);
}

/** The owner chose a plan. It changes nothing yet: TableTune turns it on. */
export async function requestPlan(orgId: string, {plan, period, contact, message}: RequestPlanInput): Promise<void> {
    const request = {
        requestedPlan: plan, billingPeriod: period, planRequestedAt: serverTimestamp(), planContact: contact, planMessage: message,
    };

    await save(orgId, request, `Failed to request a plan for organization ${orgId}`);
}

/** Gives full access without an end date. Answers a waiting request, and turns a paused organization on again. */
export async function activatePlan(orgId: string, plan: PlanId, period: BillingPeriod): Promise<void> {
    await updateOrganization(orgId, {
        status: 'active', plan, billingPeriod: period, requestedPlan: null, planRequestedAt: null, pausedAt: null,
    });
}

/** The period goes back to the one of the plan they have, because the request had replaced it. */
export async function declinePlan(orgId: string, period: BillingPeriod | null): Promise<void> {
    await updateOrganization(orgId, {billingPeriod: period, requestedPlan: null, planRequestedAt: null});
}

export async function extendTrial(organization: Organization, extraDays: number): Promise<void> {
    await updateOrganization(organization.id, {trialDays: extendedTrialDays(organization, extraDays)});
}

/** Turns the whole team off. The plan or trial stays as it is, for when the organization is turned on again. */
export async function pauseOrganization(orgId: string): Promise<void> {
    await save(orgId, {pausedAt: serverTimestamp()}, `Failed to pause organization ${orgId}`);
}

export async function resumeOrganization(orgId: string): Promise<void> {
    await updateOrganization(orgId, {pausedAt: null});
}

/** The admin sends the welcome message with their own email app, so only they know that it went out. */
export async function markWelcomeSent(orgId: string): Promise<void> {
    await save(orgId, {welcomeSentAt: serverTimestamp()}, `Failed to save that organization ${orgId} got its welcome message`);
}

export interface OrganizationUsage {
    venues: number;
    users: number;
    floorPlans: number;
}

/** What a customer uses of everything a plan limits, counted by the database. Only for the admin of TableTune. */
export async function countOrganizationUsage(orgId: string): Promise<OrganizationUsage> {
    const count = async (name: string) => (
        await withTimeLimit(getCountFromServer(query(collection(db, name), where('organizationId', '==', orgId))))
    ).data().count;

    try {
        const [venues, users, floorPlans] = await Promise.all([count('venues'), count('users'), count('floorMaps')]);

        return {venues, users, floorPlans};
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to count what organization ${orgId} uses`);
    }
}

/** Deletes a customer for good, see `deleteOrganizationWithContents`. The pause keeps the team from adding more meanwhile. */
export async function deleteOrganization(orgId: string): Promise<void> {
    await pauseOrganization(orgId);

    try {
        await deleteOrganizationWithContents(orgDocRef(orgId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete organization ${orgId}`);
    }
}
