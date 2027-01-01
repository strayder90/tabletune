import {
    collection,
    addDoc,
    doc,
    runTransaction,
    updateDoc,
    deleteDoc,
    query,
    where,
    serverTimestamp,
} from 'firebase/firestore';
import type {DocumentReference} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {readFirstFormattedDocument, readFormattedDocument, readFormattedDocumentsByIds} from '@/services/formattedReads';
import {FirestoreServiceError, mapToFirestoreServiceError} from '@/services/errors';
import {ownChanges} from '@/services/ownChanges';
import {renameGuestOnBookings} from '@/services/reservations';
import {confirmWrite} from '@/services/timedReads';
import type {
    GuestProfile,
    CreateGuestProfileInput,
    UpdateGuestProfileInput,
} from '@/types/firestore';

const COLLECTION_NAME = 'guestProfiles' as const;

/** Blank guest contact input is stored as `null`; formatting is otherwise preserved. */
function normalizeGuestPhone(phoneNumber: string | null | undefined): string | null {
    return phoneNumber?.trim() || null;
}

function guestDocRef(guestId: string): DocumentReference {
    return doc(db, COLLECTION_NAME, guestId);
}

/**
 * Retrieves a single guest profile document by ID.
 *
 * Returns the guest profile data, or `null` if the document does not exist.
 */
export async function getGuest(guestId: string): Promise<GuestProfile | null> {
    return readFormattedDocument<GuestProfile>(() => guestDocRef(guestId), `Failed to get guest ${guestId}`);
}


/** The given guests of the organization, in no particular order. Ids without a profile are left out. */
export async function getGuestsByIds(orgId: string, guestIds: readonly string[]): Promise<GuestProfile[]> {
    return readFormattedDocumentsByIds(COLLECTION_NAME, orgId, guestIds, getGuest, `Failed to get guests for organization ${orgId}`);
}

/**
 * Find a guest by phone number within an organization.
 *
 * Phone-based dedup lookup (ADR-012). Returns the first match or null
 * when no guest with that phone exists in the organization.
 */
export async function getGuestByPhone(orgId: string, phoneNumber: string): Promise<GuestProfile | null> {
    return readFirstFormattedDocument<GuestProfile>(() => query(
        collection(db, COLLECTION_NAME),
        where('organizationId', '==', orgId),
        where('phoneNumber', '==', phoneNumber)
    ), `Failed to get guest by phone for organization ${orgId}`);
}

/**
 * Creates a new guest profile document with an auto-generated ID.
 *
 * Returns the newly created document ID.
 * The `createdAt` and `updatedAt` fields are set to the Firestore server timestamp.
 */
export async function createGuest(data: CreateGuestProfileInput): Promise<string> {
    try {
        const docRef = await addDoc(collection(db, COLLECTION_NAME), {
            ...data,
            phoneNumber: normalizeGuestPhone(data.phoneNumber),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        });

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to create guest');
    }
}

/**
 * Finds an existing guest by phone number, or creates a new one if none exists.
 *
 * Phone-based dedup (ADR-012). Checks within the same organization.
 * If an existing guest is found and the name differs, updates the name.
 * A non-empty email is written on the same update; a blank email never
 * erases the stored address.
 * Blank phone numbers never dedup: the reservation form allows empty input, and
 * matching phoneNumber == null would collapse every no-phone guest into one shared
 * profile (last-write-wins name overwrite). Always creates a fresh guest.
 * Returns the guest ID (existing or newly created).
 * Note: Firestore has no unique constraint — this reduces but doesn't
 * eliminate the race window. Real uniqueness requires a Phone Number → guestId
 * shadow collection with a security rule enforce-unique constraint.
 */
export async function findOrCreateGuest(data: CreateGuestProfileInput): Promise<string> {
    try {
        const phoneNumber = normalizeGuestPhone(data.phoneNumber);

        // Blank phone must never dedup — a null value would otherwise collapse
        // every no-phone guest into one shared profile. Always create fresh.
        if (phoneNumber) {
            const existing = await getGuestByPhone(data.organizationId, phoneNumber);

            if (existing) {
                const guestUpdates: UpdateGuestProfileInput = {};

                // Update name if it differs (e.g. "John Doe" → "Jane Doe") — only for real phones
                if (existing.firstName !== data.firstName || existing.lastName !== data.lastName) {
                    guestUpdates.firstName = data.firstName;
                    guestUpdates.lastName = data.lastName;
                }

                if (phoneNumber !== (existing.phoneNumber ?? null)) {
                    guestUpdates.phoneNumber = phoneNumber;
                }

                const email = data.email?.trim() ?? '';

                // Blank submission preserves a stored address; email is never a dedup key.
                if (email) {
                    guestUpdates.email = email;
                }

                if (Object.keys(guestUpdates).length > 0) {
                    await updateGuest(existing.id, guestUpdates);
                }

                return existing.id;
            }
        }

        return await createGuest({...data, phoneNumber});
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to find or create guest');
    }
}

/**
 * Updates an existing guest profile document with partial data.
 *
 * Only the fields provided in `data` are updated. The `updatedAt` field is
 * automatically set to the current server timestamp.
 *
 * A new name also goes on the bookings of the guest. Nobody waits for that, and `editedBookingId` is left out: the
 * form saves that one itself, and two writes to one booking at the same time slow each other down.
 *
 * `seen` is the guest as the form showed it: then nothing is written over what a colleague entered meanwhile.
 */
export async function updateGuest(guestId: string, data: UpdateGuestProfileInput, editedBookingId?: string, seen?: GuestProfile): Promise<void> {
    try {
        const {phoneNumber, ...guestUpdates} = data;

        const changes = {...guestUpdates, ...(phoneNumber === undefined ? {} : {phoneNumber: normalizeGuestPhone(phoneNumber)})};
        const ref = guestDocRef(guestId);

        if (seen) {
            await confirmWrite(runTransaction(db, async (transaction) => {
                const guest = await transaction.get(ref);

                if (!guest.exists()) throw new FirestoreServiceError('not-found', 'Guest not found');

                transaction.update(ref, {...ownChanges(changes, seen, [guest.data()]), updatedAt: serverTimestamp()});
            }));
        } else {
            await updateDoc(ref, {...changes, updatedAt: serverTimestamp()});
        }
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to update guest ${guestId}`);
    }

    if (data.firstName !== undefined || data.lastName !== undefined) void copyNameToBookings(guestId, editedBookingId);
}

async function copyNameToBookings(guestId: string, editedBookingId?: string): Promise<void> {
    try {
        const guest = await getGuest(guestId);

        if (guest) {
            const {firstName, lastName, organizationId} = guest;

            await renameGuestOnBookings(guestId, organizationId, {firstName, lastName}, editedBookingId);
        }
    } catch { /* The guest itself is saved. The bookings show the name they had. */ }
}

/**
 * Deletes a guest profile document by ID.
 */
export async function deleteGuest(guestId: string): Promise<void> {
    try {
        await deleteDoc(guestDocRef(guestId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, `Failed to delete guest ${guestId}`);
    }
}
