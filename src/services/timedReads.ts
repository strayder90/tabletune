// eslint-disable-next-line no-restricted-imports -- the one place that wraps the plain reads
import {getDoc as firestoreGetDoc, getDocsFromServer} from 'firebase/firestore';
import type {DocumentData, DocumentReference, DocumentSnapshot, Query, QuerySnapshot} from 'firebase/firestore';

import {FirestoreServiceError, isConnectionError, mapToFirestoreServiceError, READ_TIMEOUT_CODE, UNCONFIRMED_CODE} from '@/services/errors';

/** Longer than Firestore needs to notice by itself that it is offline (10 seconds). */
export const READ_TIMEOUT_MS = 20_000;

/**
 * Firestore waits for an answer without a limit once its connection is open. When that connection silently dies, the read
 * never settles, and every page that shares it through the query cache would load forever.
 */
export async function withTimeLimit<T>(answer: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<never>((_, reject) => {
        timer = setTimeout(
            () => reject(new FirestoreServiceError(READ_TIMEOUT_CODE, 'The database did not answer in time.')),
            READ_TIMEOUT_MS
        );
    });

    try {
        return await Promise.race([answer, limit]);
    } finally {
        clearTimeout(timer);
    }
}

/**
 * For a write that a page waits for. Giving up does not take it back: Firestore keeps it and sends it when the connection returns, and
 * an answer can also get lost on its way. So this ends as "unconfirmed" and never as "failed".
 */
export async function confirmWrite<T>(write: Promise<T>): Promise<T> {
    try {
        return await withTimeLimit(write);
    } catch (error: unknown) {
        if (!isConnectionError(mapToFirestoreServiceError(error, ''))) throw error;

        throw new FirestoreServiceError(UNCONFIRMED_CODE, 'The database did not confirm the change.');
    }
}

export function getDoc<App = DocumentData, Db extends DocumentData = DocumentData>(
    reference: DocumentReference<App, Db>
): Promise<DocumentSnapshot<App, Db>> {
    return withTimeLimit(firestoreGetDoc(reference));
}

/**
 * Reads a list from the server only. Firestore's own `getDocs` answers without a connection from its memory, which is
 * usually an empty list: the page would show "nothing here" and keep it as the truth.
 */
export function getDocs<App = DocumentData, Db extends DocumentData = DocumentData>(
    query: Query<App, Db>
): Promise<QuerySnapshot<App, Db>> {
    return withTimeLimit(getDocsFromServer(query));
}
