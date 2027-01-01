import {collection, doc, limit, query, runTransaction, serverTimestamp, where} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, mapToFirestoreServiceError, RefusedError, UNCONFIRMED_CODE} from '@/services/errors';
import {readFirstFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {deleteAuthAccount, sendPasswordEmail, signUpWithIdentityToolkit} from '@/services/identityToolkit';
import {watchFormattedDocuments} from '@/services/liveReads';
import {confirmWrite, getDoc} from '@/services/timedReads';
import {TRIAL_DAYS} from '@/utils/organizationAccess';
import type {ApproveRequestInput, Organization, RegistrationRequest} from '@/types/firestore';

const COLLECTION_NAME = 'registrationRequests' as const;
const LIST_FAILED = 'Failed to get the requests';

/** Anybody can send the form on the website, so a flood of requests must not load without end. */
const MOST_AT_ONCE = 100;

const pendingRequests = () => query(collection(db, COLLECTION_NAME), where('status', '==', 'pending'), limit(MOST_AT_ONCE));

export async function getPendingRequests(): Promise<RegistrationRequest[]> {
    return readFormattedDocuments<RegistrationRequest>(pendingRequests, LIST_FAILED);
}

export const watchPendingRequests = watchFormattedDocuments<RegistrationRequest>(pendingRequests, LIST_FAILED);

/** Nobody ever sees or types it: the owner chooses a password with the link in the email. */
function makeUnknownPassword(): string {
    return `Aa1!${crypto.randomUUID()}${crypto.randomUUID()}`;
}

const alreadyAnswered = () => new FirestoreServiceError('requests/already-answered', 'This request was already answered.');

/** Writes the organization and its owner, and closes the request, or does none of it. */
async function writeCustomer(request: RegistrationRequest, input: ApproveRequestInput, ownerId: string, adminId: string): Promise<void> {
    const requestRef = doc(db, COLLECTION_NAME, request.id);
    // The app uses one id for an organization and its main owner.
    const organizationRef = doc(db, 'organizations', ownerId);
    const dates = {createdAt: serverTimestamp(), updatedAt: serverTimestamp()};

    await runTransaction(db, async (transaction) => {
        // Firestore tries again when the answer to a save got lost. This owner is new, so this is what the first try saved.
        if ((await transaction.get(organizationRef)).exists()) return;

        const stored = await transaction.get(requestRef);

        if (stored.data()?.status !== 'pending') throw alreadyAnswered();

        transaction.set(organizationRef, {
            name: input.organizationName,
            slug: input.slug,
            status: 'trial',
            ownerId,
            trialDays: TRIAL_DAYS,
            trialStartedAt: null,
            pausedAt: null,
            plan: null,
            requestedPlan: null,
            planRequestedAt: null,
            requestedAt: stored.data()?.createdAt ?? null,
            createdBy: adminId,
            ...dates,
        });
        transaction.set(doc(db, 'users', ownerId), {
            uid: ownerId,
            organizationId: ownerId,
            firstName: request.firstName,
            lastName: request.lastName,
            email: input.ownerEmail,
            phoneNumber: null,
            role: 'venue_owner',
            venueIds: [],
            isActive: true,
            createdBy: adminId,
            ...dates,
        });
        transaction.update(requestRef, {status: 'approved'});
    });
}

async function makeLogin(email: string): Promise<{localId: string; idToken: string}> {
    try {
        return await signUpWithIdentityToolkit(email, makeUnknownPassword());
    } catch (error: unknown) {
        // Never take over that login: whoever made it knows its password, and may not be the one who asked.
        if (error instanceof FirestoreServiceError && error.code === 'auth/email-already-in-use') {
            throw new RefusedError(error.code, 'This email already has a login. If nobody uses it, delete it in Firebase under '
                + 'Authentication and approve again. Otherwise enter another email.');
        }

        throw error;
    }
}

/** After an error nobody knows whether the customer was saved, and a customer must not lose their login. */
async function wasCustomerSaved(ownerId: string): Promise<boolean> {
    try {
        return (await getDoc(doc(db, 'organizations', ownerId))).exists();
    } catch {
        throw new RefusedError(UNCONFIRMED_CODE, 'The connection was lost, so it is unclear whether this was saved. '
            + 'Look for the organization under Customers before you try again.');
    }
}

export interface ApprovedRequest {
    organizationId: string;
    emailSent: boolean;
}

/**
 * Makes a customer of a request: a login for the owner, the organization with its free trial, and an email with which the
 * owner chooses a password. Reports whether that email was sent, because without it the customer exists all the same.
 */
export async function approveRequest(request: RegistrationRequest, input: ApproveRequestInput, adminId: string): Promise<ApprovedRequest> {
    const sameSlug = await readFirstFormattedDocument<Organization>(
        () => query(collection(db, 'organizations'), where('slug', '==', input.slug)), 'Failed to check the team login ending'
    );

    if (sameSlug) {
        throw new RefusedError('organizations/slug-taken', `${sameSlug.name} already uses this ending. Please choose another one.`);
    }

    const {localId, idToken} = await makeLogin(input.ownerEmail);

    try {
        await writeCustomer(request, input, localId, adminId);
    } catch (error: unknown) {
        if (!await wasCustomerSaved(localId)) {
            await deleteAuthAccount(idToken);

            throw mapToFirestoreServiceError(error, 'Failed to approve the request');
        }
    }

    try {
        await sendPasswordEmail(input.ownerEmail);

        return {organizationId: localId, emailSent: true};
    } catch {
        return {organizationId: localId, emailSent: false};
    }
}

/** Another admin may have approved it meanwhile: a customer must not end up with a declined request. */
export async function declineRequest(requestId: string): Promise<void> {
    const requestRef = doc(db, COLLECTION_NAME, requestId);

    try {
        await confirmWrite(runTransaction(db, async (transaction) => {
            const status = (await transaction.get(requestRef)).data()?.status;

            if (status === 'pending') transaction.update(requestRef, {status: 'declined'});
            else if (status !== 'declined') throw alreadyAnswered();
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to decline the request');
    }
}
