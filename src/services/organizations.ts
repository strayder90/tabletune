import {doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {
    Organization,
    CreateOrganizationInput,
    UpdateOrganizationInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'organizations' as const;

function orgDocRef(orgId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, orgId);
}

/**
 * Retrieves a single organization document by ID.
 *
 * Returns the organization data, or `null` if the document does not exist.
 */
export async function getOrganization(orgId: string): Promise<Organization | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(orgDocRef(orgId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Organization;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get organization ${orgId}`);
    }
}

/**
 * Creates a new organization document with the given ID and input data.
 *
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createOrganization(orgId: string, data: CreateOrganizationInput): Promise<void> {
    try {
        await setDoc(orgDocRef(orgId), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to create organization ${orgId}`);
    }
}

/**
 * Updates an existing organization document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateOrganization(orgId: string, data: UpdateOrganizationInput): Promise<void> {
    try {
        await updateDoc(orgDocRef(orgId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update organization ${orgId}`);
    }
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
