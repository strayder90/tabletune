import {
    collection,
    doc,
    addDoc,
    getDoc,
    getDocs,
    updateDoc,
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
    Table,
    CreateTableInput,
    UpdateTableInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'tables' as const;

function tableDocRef(tableId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, tableId);
}

/**
 * Retrieves a single table document by ID.
 *
 * Returns the table data, or `null` if the document does not exist.
 */
export async function getTable(tableId: string): Promise<Table | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(tableDocRef(tableId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Table;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get table ${tableId}`);
    }
}

/**
 * Retrieves all tables for a given venue.
 *
 * Returns an empty array when no tables are found.
 */
export async function getTablesByVenue(
    venueId: string
): Promise<Table[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('venueId', '==', venueId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Table);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get tables for venue ${venueId}`);
    }
}

/**
 * Retrieves all tables assigned to a given floor map within a venue.
 *
 * The `venueId` filter is MANDATORY — the security rules gate table reads on
 * `resource.data.venueId` (venue → org lookup), so list queries must constrain
 * it or Firestore denies the query (cross-tenant isolation contract).
 *
 * Returns an empty array when no tables are found.
 */
export async function getTablesByFloorMap(venueId: string, floorMapId: string): Promise<Table[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('venueId', '==', venueId),
            where('floorMapId', '==', floorMapId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Table);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get tables for floor map ${floorMapId}`);
    }
}

/**
 * Creates a new table document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 */
export async function createTable(data: CreateTableInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create table');
    }
}

/**
 * Updates an existing table document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateTable(tableId: string, data: UpdateTableInput): Promise<void> {
    try {
        await updateDoc(tableDocRef(tableId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update table ${tableId}`);
    }
}

/**
 * Deletes a table document by ID.
 */
export async function deleteTable(tableId: string): Promise<void> {
    try {
        await deleteDoc(tableDocRef(tableId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete table ${tableId}`);
    }
}
