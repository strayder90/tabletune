import {collection, doc, limit, orderBy, query, runTransaction, serverTimestamp, Timestamp} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {mapWatch, watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';
import {confirmWrite} from '@/services/timedReads';
import type {Watch} from '@/services/liveReads';
import type {AppUser, CustomerPayments, Organization, Payment, PaymentSummary} from '@/types/firestore';
import {timestampToDateString} from '@/utils/date-utils';
import {summarizePayments, updateSummary} from '@/utils/paymentSummary';

const COLLECTION_NAME = 'payments' as const;
const READ_FAILED = 'Failed to get the payments';

const paymentsDocRef = (organizationId: string) => doc(db, COLLECTION_NAME, organizationId);

type StoredPayment = Omit<Payment, 'paidAt' | 'paidUntil'> & Record<'paidAt' | 'paidUntil', unknown>;

interface StoredPayments {
    id: string;
    organizationName: string;
    /** Of the owner at the last payment, so that it is still known who paid once the customer is deleted. */
    firstName?: string;
    lastName?: string;
    email?: string;
    entries: StoredPayment[];
    updatedAt?: unknown;
}

interface StoredSummary {
    paidUntilByCustomer: Record<string, unknown>;
    centsByQuarter: Record<string, number>;
    updatedAt: unknown;
}

/** The shared reads turn only the dates of the document itself into text, not those inside its list. */
const toEntries = (stored: readonly StoredPayment[]): Payment[] => stored.map((entry) => ({
    ...entry, paidAt: timestampToDateString(entry.paidAt) ?? '', paidUntil: timestampToDateString(entry.paidUntil) ?? '',
}));

/** Whoever never paid has no document. */
function toPayments(organizationId: string, stored: StoredPayments | null): CustomerPayments {
    return {id: organizationId, organizationName: stored?.organizationName ?? '', entries: toEntries(stored?.entries ?? [])};
}

/** What one customer ever paid. Only for the admin of TableTune; the rules refuse anybody else. */
export async function getPayments(organizationId: string): Promise<CustomerPayments> {
    return toPayments(organizationId, await readFormattedDocument<StoredPayments>(() => paymentsDocRef(organizationId), READ_FAILED));
}

/** Follows what `getPayments` reads. */
export function watchPayments(organizationId: string): Watch<CustomerPayments> {
    return mapWatch(watchFormattedDocument<StoredPayments>(() => paymentsDocRef(organizationId), READ_FAILED), (stored) => toPayments(organizationId, stored));
}

const everyPayment = () => collection(db, COLLECTION_NAME);
const isSummary = (stored: object | undefined): stored is StoredSummary => stored !== undefined && 'centsByQuarter' in stored;
const toAllPayments = (stored: StoredPayments[]) => stored.filter((item) => !isSummary(item)).map((payments) => toPayments(payments.id, payments));

/**
 * What every customer ever paid, also those who were deleted since. One question, but one read for each of them, so it is not for
 * every visit of a page: see `useAllPayments`.
 */
export async function getAllPayments(): Promise<CustomerPayments[]> {
    return toAllPayments(await readFormattedDocuments<StoredPayments>(everyPayment, READ_FAILED));
}

/** Follows what `getAllPayments` reads. */
export const watchAllPayments = mapWatch(watchFormattedDocuments<StoredPayments>(everyPayment, READ_FAILED), toAllPayments);

/** Behind every other id, so that it comes first among documents that were saved in the same moment. */
const SUMMARY_ID = '~summary';
const SUMMARY_FIELDS: (keyof StoredSummary)[] = ['paidUntilByCustomer', 'centsByQuarter', 'updatedAt'];

const summaryDocRef = () => doc(db, COLLECTION_NAME, SUMMARY_ID);
/**
 * Every save of a payment updates the summary in the same step. So the summary is the last document that changed, unless somebody
 * saved a payment without it, such as an older version of the app: then it is out of date, and nobody may use it.
 */
const lastChange = () => query(everyPayment(), orderBy('updatedAt', 'desc'), limit(1));

const toSummary = ({paidUntilByCustomer, centsByQuarter}: StoredSummary): PaymentSummary => ({
    centsByQuarter,
    paidUntilByCustomer: Object.fromEntries(Object.entries(paidUntilByCustomer).map(([id, paidUntil]) => [id, timestampToDateString(paidUntil) ?? ''])),
});

const toCurrentSummary = ([latest]: object[]): PaymentSummary | null => isSummary(latest) ? toSummary(latest) : null;

/** What all payments come to, for one read. `null` when there is no summary yet or it is out of date: then only `getAllPayments` knows. */
export async function getPaymentSummary(): Promise<PaymentSummary | null> {
    return toCurrentSummary(await readFormattedDocuments<object>(lastChange, READ_FAILED));
}

/** Follows what `getPaymentSummary` reads. */
export const watchPaymentSummary = mapWatch(watchFormattedDocuments<object>(lastChange, READ_FAILED), toCurrentSummary);

type Changed = Pick<StoredPayments, 'updatedAt'> | undefined;
const versionOf = (stored: Changed): string | null => timestampToDateString(stored?.updatedAt);

/** Reads everything once more when the summary can't be used, so that the payment that is saved now also repairs it. */
async function rebuildSummary() {
    if (await getPaymentSummary()) return null;
    const stored = await readFormattedDocuments<StoredPayments>(everyPayment, READ_FAILED);
    const versions = new Map(stored.map((item) => [item.id, versionOf(item)]));

    return {
        summary: summarizePayments(toAllPayments(stored)),
        /** Whether this document is still as it was read. */
        isUnchanged: (id: string, now: Changed) => (versions.get(id) ?? null) === versionOf(now),
    };
}

/** Without a profile of the owner nothing is written, so that what is known from before stays. */
const toPayer = (owner: Partial<AppUser> | undefined): Pick<StoredPayments, 'firstName' | 'lastName' | 'email'> =>
    owner ? {firstName: owner.firstName ?? '', lastName: owner.lastName ?? '', email: owner.email ?? ''} : {};

/** Changes the payments of one customer and, in the same step, the summary of all. Only a new payment names who pays. */
async function changePayments(
    organizationId: string, change: (stored: StoredPayment[]) => StoredPayment[], payer?: Pick<Organization, 'name' | 'ownerId'>
): Promise<void> {
    const reference = paymentsDocRef(organizationId);
    const rebuilt = await rebuildSummary();

    await confirmWrite(runTransaction(db, async (transaction) => {
        const [customer, summary, owner] = (await Promise.all([
            reference, summaryDocRef(), ...(payer ? [doc(db, 'users', payer.ownerId)] : []),
        ].map((wanted) => transaction.get(wanted)))).map((snapshot) => snapshot.data());
        const before: StoredPayment[] = customer?.entries ?? [];
        const entries = change(before);
        // Somebody else was faster. Without this payment the summary is out of date for everybody, and the next payment repairs it.
        const known = !rebuilt ? isSummary(summary) && toSummary(summary)
            : rebuilt.isUnchanged(organizationId, customer) && rebuilt.isUnchanged(SUMMARY_ID, summary) && rebuilt.summary;

        if (payer) transaction.set(reference, {organizationName: payer.name, ...toPayer(owner), entries, updatedAt: serverTimestamp()}, {merge: true});
        else transaction.update(reference, {entries, updatedAt: serverTimestamp()});

        if (!known) return;
        const {paidUntilByCustomer, centsByQuarter} = updateSummary(known, organizationId, toEntries(before), toEntries(entries));

        transaction.set(summaryDocRef(), {
            centsByQuarter, updatedAt: serverTimestamp(),
            paidUntilByCustomer: Object.fromEntries(Object.entries(paidUntilByCustomer).map(([id, paidUntil]) => [id, Timestamp.fromDate(new Date(paidUntil))])),
        } satisfies StoredSummary, {mergeFields: SUMMARY_FIELDS});
    }));
}

/**
 * Writes down a payment. When the answer got lost and the same payment is sent again, it takes the place of the first one, also
 * when its amount or its note was corrected in between.
 */
export async function recordPayment({id, ...payer}: Pick<Organization, 'id' | 'name' | 'ownerId'>, payment: Payment): Promise<void> {
    const entry = {
        ...payment, paidAt: Timestamp.fromDate(new Date(payment.paidAt)), paidUntil: Timestamp.fromDate(new Date(payment.paidUntil)),
    };

    try {
        await changePayments(id, (stored) => [...stored.filter((other) => other.id !== payment.id), entry], payer);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to save the payment');
    }
}

/** Takes back a payment that was written down by mistake. */
export async function removePayment(organizationId: string, paymentId: string): Promise<void> {
    try {
        await changePayments(organizationId, (stored) => stored.filter(({id}) => id !== paymentId));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to remove the payment');
    }
}
