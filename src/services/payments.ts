import {doc, runTransaction, serverTimestamp, Timestamp} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {readFormattedDocument} from '@/services/formattedReads';
import {mapWatch, watchFormattedDocument} from '@/services/liveReads';
import {confirmWrite} from '@/services/timedReads';
import type {Watch} from '@/services/liveReads';
import type {CustomerPayments, Organization, Payment} from '@/types/firestore';
import {timestampToDateString} from '@/utils/date-utils';

const COLLECTION_NAME = 'payments' as const;
const READ_FAILED = 'Failed to get the payments';

const paymentsDocRef = (organizationId: string) => doc(db, COLLECTION_NAME, organizationId);

/** The shared reads turn only the dates of the document itself into text, not those inside its list. Whoever never paid has no document. */
function toPayments(organizationId: string, stored: CustomerPayments | null): CustomerPayments {
    return {
        id: organizationId, organizationName: '', ...stored,
        entries: (stored?.entries ?? []).map((entry) => ({
            ...entry, paidAt: timestampToDateString(entry.paidAt) ?? '', paidUntil: timestampToDateString(entry.paidUntil) ?? '',
        })),
    };
}

/** What one customer ever paid. Only for the admin of TableTune; the rules refuse anybody else. */
export async function getPayments(organizationId: string): Promise<CustomerPayments> {
    return toPayments(organizationId, await readFormattedDocument<CustomerPayments>(() => paymentsDocRef(organizationId), READ_FAILED));
}

/** Follows what `getPayments` reads. */
export function watchPayments(organizationId: string): Watch<CustomerPayments> {
    return mapWatch(watchFormattedDocument<CustomerPayments>(() => paymentsDocRef(organizationId), READ_FAILED), (stored) => toPayments(organizationId, stored));
}

/**
 * Writes down a payment. When the answer got lost and the same payment is sent again, it takes the place of the first one, also
 * when its amount or its note was corrected in between.
 */
export async function recordPayment({id, name}: Pick<Organization, 'id' | 'name'>, payment: Payment): Promise<void> {
    const entry = {
        ...payment, paidAt: Timestamp.fromDate(new Date(payment.paidAt)), paidUntil: Timestamp.fromDate(new Date(payment.paidUntil)),
    };

    const reference = paymentsDocRef(id);

    try {
        await confirmWrite(runTransaction(db, async (transaction) => {
            const stored: Pick<Payment, 'id'>[] = (await transaction.get(reference)).data()?.entries ?? [];
            const entries = [...stored.filter((other) => other.id !== payment.id), entry];

            transaction.set(reference, {organizationName: name, entries, updatedAt: serverTimestamp()}, {merge: true});
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to save the payment');
    }
}

/** Takes back a payment that was written down by mistake. */
export async function removePayment(organizationId: string, paymentId: string): Promise<void> {
    const reference = paymentsDocRef(organizationId);

    try {
        await confirmWrite(runTransaction(db, async (transaction) => {
            const entries: Pick<Payment, 'id'>[] = (await transaction.get(reference)).data()?.entries ?? [];

            transaction.update(reference, {entries: entries.filter(({id}) => id !== paymentId), updatedAt: serverTimestamp()});
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to remove the payment');
    }
}
