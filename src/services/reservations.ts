import {
    collection,
    addDoc,
    doc,
    getDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    query,
    where,
    writeBatch,
    serverTimestamp,
} from 'firebase/firestore';
import type {
    DocumentReference,
    DocumentSnapshot,
    QuerySnapshot,
} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';
import type {
    Reservation,
    CreateReservationInput,
    UpdateReservationInput,
    ReservationStatus,
    TableStatus,
} from '@/types/firestore';

const COLLECTION_NAME = 'reservations' as const;

function reservationDocRef(reservationId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, reservationId);
}

/**
 * Retrieves a single reservation document by ID.
 *
 * Returns the reservation data, or `null` if the document does not exist.
 */
export async function getReservation(reservationId: string): Promise<Reservation | null> {
    try {
        const snapshot: DocumentSnapshot = await getDoc(reservationDocRef(reservationId));

        if (!snapshot.exists()) {
            return null;
        }

        return formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as Reservation;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get reservation ${reservationId}`);
    }
}

/**
 * Retrieves all reservations for a given event.
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByEvent(eventId: string): Promise<Reservation[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('eventId', '==', eventId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Reservation);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get reservations for event ${eventId}`);
    }
}

/**
 * Retrieves all reservations for a given event filtered by status.
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByEventWithStatus(
    eventId: string,
    status: ReservationStatus
): Promise<Reservation[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('eventId', '==', eventId),
            where('status', '==', status)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Reservation);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to get reservations for event ${eventId} with status ${status}`
        );
    }
}

/**
 * Retrieves all reservations for a given venue.
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByVenue(venueId: string): Promise<Reservation[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('venueId', '==', venueId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Reservation);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get reservations for venue ${venueId}`);
    }
}

/**
 * Retrieves all reservations for a given guest profile.
 *
 * Returns an empty array when no reservations are found.
 */
export async function getReservationsByGuest(guestId: string): Promise<Reservation[]> {
    try {
        const q = query(
            collection(db, COLLECTION_NAME),
            where('guestId', '==', guestId)
        );
        const snapshot: QuerySnapshot = await getDocs(q);

        return snapshot.docs.map((docItem) => formatDocumentDates({id: docItem.id, ...docItem.data()}) as Reservation);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to get reservations for guest ${guestId}`);
    }
}

/**
 * Creates a new reservation document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createReservation(data: CreateReservationInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create reservation');
    }
}

/**
 * Updates an existing reservation document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 */
export async function updateReservation(
    reservationId: string,
    data: UpdateReservationInput
): Promise<void> {
    try {
        await updateDoc(reservationDocRef(reservationId), {
            ...data,
            updatedAt: serverTimestamp(),
        });
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to update reservation ${reservationId}`
        );
    }
}

/**
 * Deletes a reservation document by ID.
 */
export async function deleteReservation(reservationId: string): Promise<void> {
    try {
        await deleteDoc(reservationDocRef(reservationId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to delete reservation ${reservationId}`
        );
    }
}

/**
 * Maps a reservation status to the corresponding table status.
 *
 * - 'pending'   → 'reserved'
 * - 'confirmed' → 'confirmed'
 * - 'checked_in' → 'occupied'
 * - 'cancelled'  → 'free'
 * - 'no_show'    → 'free'
 */
function reservationStatusToTableStatus(status: ReservationStatus): TableStatus {
    const statusMap: Record<ReservationStatus, TableStatus> = {
        pending: 'reserved',
        confirmed: 'confirmed',
        checked_in: 'occupied',
        cancelled: 'free',
        no_show: 'free',
    };

    return statusMap[status];
}

/**
 * Whether the given reservation status should clear the table's
 * `currentReservationId` field.
 */
function shouldClearTableReservation(status: ReservationStatus): boolean {
    return status === 'cancelled' || status === 'no_show';
}

/**
 * Creates a reservation and assigns a table atomically.
 *
 * Uses a batch write:
 * 1. Creates the Reservation document
 * 2. Updates the Table document:
 *    - Sets currentReservationId to the new reservation ID
 *    - Sets status to 'reserved'
 *
 * Returns the new Reservation document ID.
 */
export async function createReservationWithTableAssignment(
    data: CreateReservationInput,
    tableId: string
): Promise<string> {
    try {
        const batch = writeBatch(db);
        const reservationRef = doc(collection(db, COLLECTION_NAME));

        // Create the reservation document
        batch.set(reservationRef, {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        // Update the table status to reserved
        const tableRef = doc(db, 'tables', tableId);
        batch.update(tableRef, {
            currentReservationId: reservationRef.id,
            status: 'reserved' as TableStatus,
            updatedAt: serverTimestamp(),
        });

        await batch.commit();

        return reservationRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create reservation with table assignment');
    }
}

/**
 * Updates reservation status and syncs the linked table's status.
 *
 * Status → Table status mapping:
 * - 'pending'   → 'reserved'
 * - 'confirmed' → 'confirmed'
 * - 'checked_in' → 'occupied'
 * - 'cancelled'  → 'free' (clears currentReservationId)
 * - 'no_show'    → 'free' (clears currentReservationId)
 *
 * Uses a batch write for atomicity.
 */
export async function updateReservationWithTableSync(
    reservationId: string,
    newStatus: ReservationStatus,
    tableId: string
): Promise<void> {
    try {
        const batch = writeBatch(db);

        // Update the reservation status
        const reservationRef = reservationDocRef(reservationId);
        batch.update(reservationRef, {
            status: newStatus,
            updatedAt: serverTimestamp(),
        });

        // Sync the table status
        const tableRef = doc(db, 'tables', tableId);
        const tableStatus: TableStatus = reservationStatusToTableStatus(newStatus);

        if (shouldClearTableReservation(newStatus)) {
            batch.update(tableRef, {
                currentReservationId: null,
                status: tableStatus,
                updatedAt: serverTimestamp(),
            });
        } else {
            batch.update(tableRef, {
                status: tableStatus,
                updatedAt: serverTimestamp(),
            });
        }

        await batch.commit();
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(
            error,
            `Failed to update reservation ${reservationId} with table sync`
        );
    }
}
