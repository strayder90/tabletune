// eslint-disable-next-line no-restricted-imports -- the one place that wraps the plain listener
import {onSnapshot} from 'firebase/firestore';
import type {DocumentReference, DocumentSnapshot, Query, SnapshotMetadata} from 'firebase/firestore';

import {mapToFirestoreServiceError} from '@/services/errors';
import type {FirestoreServiceError} from '@/services/errors';
import {formatDocumentDates} from '@/utils/date-utils';

/** Reports the current value and every later one, until the returned function is called. An error ends it. */
export type Watch<T> = (onValue: (value: T) => void, onError: (error: FirestoreServiceError) => void) => () => void;

/** Also reports when only the metadata changes, or the moment a lost connection has caught up would go unnoticed. */
const WITH_METADATA = {includeMetadataChanges: true} as const;

/**
 * Without a connection Firestore answers from its memory, which can be an empty list. Such an answer is skipped: the page
 * keeps what it had until the server has spoken.
 */
const isFromServer = ({metadata}: {metadata: SnapshotMetadata}): boolean => !metadata.fromCache;

/** A change made on this device shows before the server has given it a time, so that time is estimated. */
function toFormatted<T>(snapshot: DocumentSnapshot): T {
    return formatDocumentDates({...snapshot.data({serverTimestamps: 'estimate'}), id: snapshot.id}) as T;
}

/** A listener that cannot even start is reported like any other failure, because nobody can catch it where it is started. */
function start(subscribe: (onRefused: (error: unknown) => void) => () => void, errorContext: string, onError: (error: FirestoreServiceError) => void): () => void {
    const refuse = (error: unknown) => onError(mapToFirestoreServiceError(error, errorContext));

    try {
        return subscribe(refuse);
    } catch (error: unknown) {
        const report = setTimeout(() => refuse(error), 0);

        return () => clearTimeout(report);
    }
}

export function watchFormattedDocument<T>(reference: () => DocumentReference, errorContext: string): Watch<T | null> {
    return (onValue, onError) => start((onRefused) => onSnapshot(reference(), WITH_METADATA, (snapshot) => {
        if (isFromServer(snapshot)) onValue(snapshot.exists() ? toFormatted<T>(snapshot) : null);
    }, onRefused), errorContext, onError);
}

/** One change in a list of hundreds works through that one document. The others stay the same objects, so nothing that shows them is drawn again. */
export function watchFormattedDocuments<T>(query: () => Query, errorContext: string): Watch<T[]> {
    return (onValue, onError) => start((onRefused) => {
        let rows: T[] | undefined;

        return onSnapshot(query(), WITH_METADATA, (snapshot) => {
            if (!rows) {
                // Start with the first authoritative order. No need to decode cached rows or build a second list of changes.
                if (!isFromServer(snapshot)) return;
                rows = snapshot.docs.map(toFormatted<T>);
            } else {
                // Indices apply in sequence, even across a disconnect. Never splice an array already given to React.
                const changes = snapshot.docChanges(WITH_METADATA);

                if (changes.length) rows = rows.slice();

                for (const {doc, oldIndex, newIndex} of changes) {
                    if (oldIndex === newIndex) rows[newIndex] = toFormatted<T>(doc);
                    else {
                        if (oldIndex !== -1) rows.splice(oldIndex, 1);

                        if (newIndex !== -1) rows.splice(newIndex, 0, toFormatted<T>(doc));
                    }
                }
            }

            if (isFromServer(snapshot)) onValue(rows);
        }, onRefused);
    }, errorContext, onError);
}

export function mapWatch<T, R>(watch: Watch<T>, change: (value: T) => R): Watch<R> {
    return (onValue, onError) => watch((value) => onValue(change(value)), onError);
}

/** Joins two lists, from the moment both are known. */
export function watchBoth<A, B>(first: Watch<A[]>, second: Watch<B[]>): Watch<(A | B)[]> {
    return (onValue, onError) => {
        const stops: (() => void)[] = [];
        let a: A[] | undefined;
        let b: B[] | undefined;
        const report = () => { if (a && b) onValue([...a, ...b]); };
        const stop = () => { for (const end of stops) end(); };
        const fail = (error: FirestoreServiceError) => {
            stop();
            onError(error);
        };

        stops.push(first((value) => { a = value; report(); }, fail));
        stops.push(second((value) => { b = value; report(); }, fail));

        return stop;
    };
}
