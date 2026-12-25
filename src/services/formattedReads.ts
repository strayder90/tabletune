import type {DocumentReference, Query} from 'firebase/firestore';

import {mapToFirestoreServiceError} from '@/services/errors';
import {getDoc, getDocs} from '@/services/timedReads';
import {formatDocumentDates} from '@/utils/date-utils';

export async function readFormattedDocument<T>(reference: () => DocumentReference, errorContext: string): Promise<T | null> {
    try {
        const snapshot = await getDoc(reference());

        return snapshot.exists() ? formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as T : null;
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

        return snapshot.docs.map((item) => formatDocumentDates({id: item.id, ...item.data()}) as T);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, errorContext);
    }
}
