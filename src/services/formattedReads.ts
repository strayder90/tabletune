import {getDoc, getDocs} from 'firebase/firestore';
import type {DocumentReference, Query} from 'firebase/firestore';

import {mapToFirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';

export async function readFormattedDocument<T>(reference: () => DocumentReference, errorContext: string): Promise<T | null> {
    try {
        const snapshot = await getDoc(reference());

        return snapshot.exists() ? formatDocumentDates({id: snapshot.id, ...snapshot.data()}) as T : null;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, errorContext);
    }
}

export async function readFormattedDocuments<T>(query: () => Query, errorContext: string): Promise<T[]> {
    try {
        const snapshot = await getDocs(query());

        return snapshot.docs.map((item) => formatDocumentDates({id: item.id, ...item.data()}) as T);
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, errorContext);
    }
}
