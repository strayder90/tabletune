import {arrayUnion, collection, doc, runTransaction, serverTimestamp, setDoc, Timestamp} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {readFormattedDocuments} from '@/services/formattedReads';
import {mapWatch, watchFormattedDocuments} from '@/services/liveReads';
import {withTimeLimit} from '@/services/timedReads';
import type {CustomerPayments, Organization, Payment} from '@/types/firestore';
import {timestampToDateString} from '@/utils/date-utils';

const COLLECTION_NAME = 'payments' as const;
const LIST_FAILED = 'Failed to get the payments';

const allPayments = () => collection(db, COLLECTION_NAME);

/** The shared reads turn only the dates of the document itself into text, not those inside its list. */
function formatEntries(customers: CustomerPayments[]): CustomerPayments[] {
    return customers.map((customer) => ({
        ...customer,
        entries: (customer.entries ?? []).map((entry) => ({
            ...entry, paidAt: timestampToDateString(entry.paidAt) ?? '', paidUntil: timestampToDateString(entry.paidUntil) ?? '',
        })),
    }));
}

/** One document for each customer who ever paid. Only for the admin of TableTune; the rules refuse anybody else. */
export async function getPayments(): Promise<CustomerPayments[]> {
    return formatEntries(await readFormattedDocuments<CustomerPayments>(allPayments, LIST_FAILED));
}

export const watchPayments = mapWatch(watchFormattedDocuments<CustomerPayments>(allPayments, LIST_FAILED), formatEntries);

/**
 * Writes down a payment. When the answer got lost and the same payment is sent again, it is stored once: Firestore adds
 * nothing to a list that is already in it.
 */
export async function recordPayment({id, name}: Pick<Organization, 'id' | 'name'>, payment: Payment): Promise<void> {
    const entry = {
        ...payment, paidAt: Timestamp.fromDate(new Date(payment.paidAt)), paidUntil: Timestamp.fromDate(new Date(payment.paidUntil)),
    };

    try {
        await withTimeLimit(setDoc(
            doc(db, COLLECTION_NAME, id), {organizationName: name, entries: arrayUnion(entry), updatedAt: serverTimestamp()}, {merge: true}
        ));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to save the payment');
    }
}

/** Takes back a payment that was written down by mistake. */
export async function removePayment(organizationId: string, paymentId: string): Promise<void> {
    const reference = doc(db, COLLECTION_NAME, organizationId);

    try {
        await withTimeLimit(runTransaction(db, async (transaction) => {
            const entries: Pick<Payment, 'id'>[] = (await transaction.get(reference)).data()?.entries ?? [];

            transaction.update(reference, {entries: entries.filter(({id}) => id !== paymentId), updatedAt: serverTimestamp()});
        }));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to remove the payment');
    }
}
