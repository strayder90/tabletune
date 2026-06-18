import {
    collection,
    addDoc,
    doc,
    getDoc,
    getDocs,
    deleteDoc,
    query,
    where,
    serverTimestamp,
} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, QuerySnapshot} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {
    ActivityLog,
    ActivityEntityType,
    CreateActivityLogInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'activity_logs' as const;

function activityLogDocRef(logId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, logId);
}

/**
 * Retrieves a single activity log entry by ID.
 *
 * Returns the activity log data, or `null` if the document does not exist.
 *
 * @remarks Activity logs are append-only — documents are never updated after creation.
 */
export async function getActivityLog(logId: string): Promise<ActivityLog | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(activityLogDocRef(logId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as ActivityLog;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get activity log ${logId}`);
    }
}

/**
 * Retrieves all activity log entries for a given venue.
 *
 * Returns an empty array when no log entries are found.
 *
 * @remarks Activity logs are append-only — documents are never modified after creation.
 */
export async function getActivityLogsByVenue(venueId: string): Promise<ActivityLog[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('venueId', '==', venueId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as ActivityLog);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get activity logs for venue ${venueId}`);
    }
}

/**
 * Retrieves all activity log entries for a given organization.
 *
 * Returns an empty array when no log entries are found.
 *
 * @remarks Activity logs are append-only — documents are never modified after creation.
 */
export async function getActivityLogsByOrganization(orgId: string): Promise<ActivityLog[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('organizationId', '==', orgId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as ActivityLog);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get activity logs for organization ${orgId}`);
    }
}

/**
 * Creates a new activity log entry with an auto-generated ID.
 *
 * **Append-only:** The document is never modified after creation.
 * Only `createdAt` is set as a server timestamp (no `updatedAt`).
 *
 * Returns the newly created document ID.
 */
export async function createActivityLog(data: CreateActivityLogInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            diff: data.diff ?? null,
            createdAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create activity log');
    }
}

/**
 * Deletes an activity log entry by ID.
 *
 * ⚠️ **Admin cleanup only.** Activity logs are append-only by design and should
 * rarely need deletion. This function exists for data cleanup operations.
 */
export async function deleteActivityLog(logId: string): Promise<void> {
    try {
        await deleteDoc(activityLogDocRef(logId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete activity log ${logId}`);
    }
}

/**
 * Convenience helper to create an activity log entry.
 *
 * Intended to be called from mutation `onSuccess` handlers to log key actions:
 * - Event created, updated, deleted
 * - Reservation created, status changed, deleted
 * - Guest created, updated
 * - Table assigned, moved
 *
 * Returns the log entry ID.
 */
export async function logActivity(params: {
    organizationId: string;
    venueId: string | null;
    userId: string;
    entityType: ActivityEntityType;
    entityId: string;
    action: string;
    diff?: Record<string, unknown> | null;
}): Promise<string> {
    return createActivityLog({
        organizationId: params.organizationId,
        venueId: params.venueId,
        userId: params.userId,
        entityType: params.entityType,
        entityId: params.entityId,
        action: params.action,
        diff: params.diff ?? null,
    });
}
