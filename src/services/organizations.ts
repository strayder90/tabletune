import {collection, deleteDoc, doc, serverTimestamp, updateDoc} from 'firebase/firestore';
import type {DocumentData, DocumentReference, UpdateData} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {mapToFirestoreServiceError} from '@/services/errors';
import {watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';
import {withTimeLimit} from '@/services/timedReads';
import type {Watch} from '@/services/liveReads';
import {extendedTrialDays} from '@/utils/organizationAccess';
import type {Organization, PlanId, UpdateOrganizationInput} from '@/types/firestore';

const COLLECTION_NAME = 'organizations' as const;
const LIST_FAILED = 'Failed to get the organizations';

function orgDocRef(orgId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, orgId);
}

/** Every write has a time limit: without a connection Firestore never settles it, and a window would wait forever. */
async function save(orgId: string, changes: UpdateData<DocumentData>, errorContext: string): Promise<void> {
    try {
        await withTimeLimit(updateDoc(orgDocRef(orgId), {...changes, updatedAt: serverTimestamp()}));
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
export async function requestPlan(orgId: string, plan: PlanId): Promise<void> {
    await save(orgId, {requestedPlan: plan, planRequestedAt: serverTimestamp()}, `Failed to request a plan for organization ${orgId}`);
}

/** Gives full access without an end date. Answers a waiting request, and turns a paused organization on again. */
export async function activatePlan(orgId: string, plan: PlanId): Promise<void> {
    await updateOrganization(orgId, {status: 'active', plan, requestedPlan: null, planRequestedAt: null, pausedAt: null});
}

export async function declinePlan(orgId: string): Promise<void> {
    await updateOrganization(orgId, {requestedPlan: null, planRequestedAt: null});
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

/**
 * Deletes an organization document by ID.
 */
export async function deleteOrganization(orgId: string): Promise<void> {
    try {
        await deleteDoc(orgDocRef(orgId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete organization ${orgId}`);
    }
}
