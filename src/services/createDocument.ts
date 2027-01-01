import {addDoc, collection, serverTimestamp} from 'firebase/firestore';
import type {DocumentData} from 'firebase/firestore';

import {db} from '@/firebase/firebase';
import {mapToFirestoreServiceError} from '@/services/errors';
import {confirmWrite} from '@/services/timedReads';

/** Adds a document with an id of its own and the time of the server, and returns that id. */
export async function createDocument(collectionName: string, data: DocumentData, failure: string): Promise<string> {
    try {
        const docRef = await confirmWrite(addDoc(collection(db, collectionName), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
        }));

        return docRef.id;
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, failure);
    }
}
