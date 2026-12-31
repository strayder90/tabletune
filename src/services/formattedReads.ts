import {collection, documentId, query, where} from 'firebase/firestore';
import type {DocumentReference, Query} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {FirestoreServiceError, isMissingIndex, mapToFirestoreServiceError} from '@/services/errors';
import {getDoc, getDocs} from '@/services/timedReads';
import {formatDocumentDates} from '@/utils/date-utils';

export async function readFormattedDocument<T>(reference: () => DocumentReference, errorContext: string): Promise<T | null> {
    try {
        const snapshot = await getDoc(reference());

        return snapshot.exists() ? formatDocumentDates({...snapshot.data(), id: snapshot.id}) as T : null;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, errorContext);
    }
}

/** Firestore accepts at most 30 values in one `in` filter, so longer lists are asked in parts. */
export function splitForInFilter(values: readonly string[]): string[][] {
    const size = 30;

    return Array.from({length: Math.ceil(values.length / size)}, (_, index) => values.slice(index * size, (index + 1) * size));
}

/** The first match of a query, or `null` when nothing matches. */
export async function readFirstFormattedDocument<T>(query: () => Query, errorContext: string): Promise<T | null> {
    const [first] = await readFormattedDocuments<T>(query, errorContext);

    return first ?? null;
}

export async function readFormattedDocuments<T>(query: () => Query, errorContext: string): Promise<T[]> {
    try {
        const snapshot = await getDocs(query());

        return snapshot.docs.map((item) => formatDocumentDates({...item.data(), id: item.id}) as T);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, errorContext);
    }
}

/** A second way to ask, for when the first one has no index yet. Every other error stays one. */
export function onlyWithoutIndex<T>(askAgain: () => Promise<T>): (error: unknown) => Promise<T> {
    return async (error) => {
        if (!isMissingIndex(error)) throw error;

        return askAgain();
    };
}

/**
 * The given documents of an organization, in no particular order. Ids without a document are left out.
 * `readOne` is for when the rules refuse the whole question, as they do when one of the documents was deleted.
 */
export async function readFormattedDocumentsByIds<T>(
    collectionName: string, organizationId: string, ids: readonly string[], readOne: (id: string) => Promise<T | null>, errorContext: string
): Promise<T[]> {
    const parts = await Promise.all(splitForInFilter(ids).map(async (some) => {
        try {
            return await readFormattedDocuments<T>(() => query(
                collection(db, collectionName),
                where('organizationId', '==', organizationId),
                where(documentId(), 'in', some)
            ), errorContext);
        } catch (error) {
            if (!(error instanceof FirestoreServiceError) || !error.code.endsWith('permission-denied')) throw error;

            return Promise.all(some.map(readOne));
        }
    }));

    return parts.flat().filter((item) => item !== null);
}
