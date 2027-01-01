import {collection, deleteDoc, doc, getCountFromServer, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where} from 'firebase/firestore';

import {auth, db} from '@/firebase/firebase';
import {FirestoreServiceError, isPermissionDeniedError, mapToFirestoreServiceError, RefusedError} from '@/services/errors';
import {readFormattedDocument, readFormattedDocuments} from '@/services/formattedReads';
import {mapWatch, watchFormattedDocuments} from '@/services/liveReads';
import type {Watch} from '@/services/liveReads';
import {confirmWrite, withTimeLimit} from '@/services/timedReads';
import {getUser} from '@/services/users';
import type {CreateSupportMessageInput, SupportMessage, SupportTopic} from '@/types/firestore';

const COLLECTION_NAME = 'supportMessages' as const;
/** Refused by the rules, which most likely means that the last message was sent less than 5 minutes ago. */
export const SEND_REFUSED_CODE = 'support/refused';
const LIST_FAILED = 'Failed to get the support messages';

/** The rules take one message of a person in each period of this length. */
const SEND_PERIOD_MS = 5 * 60_000;
/** The limits of the rules. A longer name or page is cut, because it must not stop somebody from asking for help. */
const MAX_NAME_LENGTH = 100;
const MAX_PAGE_LENGTH = 300;

const TOPICS: SupportTopic[] = ['problem', 'question', 'idea'];

/**
 * New ones first, because "new" comes after "done" in the alphabet, and then the newest. All topics are named one by one, so
 * that the same index serves them.
 */
const messagesOf = (topic: SupportTopic | null, count: number) => () =>
    query(collection(db, COLLECTION_NAME), where('topic', 'in', topic ? [topic] : TOPICS), orderBy('status', 'desc'), orderBy('createdAt', 'desc'), limit(count));

/** There can be thousands, so only as many as the page shows are read. */
export async function getSupportMessages(topic: SupportTopic | null, count: number): Promise<SupportMessage[]> {
    return readFormattedDocuments<SupportMessage>(messagesOf(topic, count), LIST_FAILED);
}

export function watchSupportMessages(topic: SupportTopic | null, count: number): Watch<SupportMessage[]> {
    return watchFormattedDocuments<SupportMessage>(messagesOf(topic, count), LIST_FAILED);
}

export async function getSupportMessage(messageId: string): Promise<SupportMessage | null> {
    return readFormattedDocument<SupportMessage>(() => doc(db, COLLECTION_NAME, messageId), LIST_FAILED);
}

const latestMessage = () => query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'), limit(1));
const toId = (messages: SupportMessage[]) => messages[0]?.id ?? null;

/** Changes when somebody writes, for the price of a single document. */
export async function getLatestSupportMessageId(): Promise<string | null> {
    return toId(await readFormattedDocuments<SupportMessage>(latestMessage, LIST_FAILED));
}

export const watchLatestSupportMessageId = mapWatch(watchFormattedDocuments<SupportMessage>(latestMessage, LIST_FAILED), toId);

/** Counted by the database, which costs one read for up to a thousand messages. */
export async function countNewSupportMessages(): Promise<Record<SupportTopic, number>> {
    const count = async (topic: SupportTopic) => {
        const open = query(collection(db, COLLECTION_NAME), where('topic', '==', topic), where('status', '==', 'new'));

        return (await withTimeLimit(getCountFromServer(open))).data().count;
    };

    try {
        const [problem, question, idea] = await Promise.all([count('problem'), count('question'), count('idea')]);

        return {problem, question, idea};
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to count the support messages');
    }
}

/** Sends a message as the person who is signed in. Their account is read again, because the rules refuse an outdated role. */
export async function sendSupportMessage({venueName, page, ...input}: CreateSupportMessageInput): Promise<void> {
    const login = auth.currentUser;
    const account = login && await getUser(login.uid);

    if (!login?.email || !account) {
        throw new RefusedError('unauthenticated', 'Log in again to send a message.');
    }

    const name = `${account.firstName ?? ''} ${account.lastName ?? ''}`.trim() || login.email;

    try {
        // One message in each period: the rules take only this id, and only once. The clock of a phone can be wrong, so the time comes
        // from a new login token.
        const {issuedAtTime} = await withTimeLimit(login.getIdTokenResult(true));
        const period = Math.floor(Date.parse(issuedAtTime) / SEND_PERIOD_MS);

        await confirmWrite(setDoc(doc(db, COLLECTION_NAME, `${login.uid}_${period}`), {
            ...input,
            venueName: venueName?.slice(0, MAX_NAME_LENGTH) || null,
            page: page?.slice(0, MAX_PAGE_LENGTH) || null,
            senderId: login.uid,
            senderName: name.slice(0, MAX_NAME_LENGTH),
            account: login.email,
            role: account.role,
            organizationId: account.organizationId ?? null,
            status: 'new',
            createdAt: serverTimestamp(),
        }));
    } catch (error: unknown) {
        const failure = mapToFirestoreServiceError(error, 'Failed to send the message');

        throw isPermissionDeniedError(failure) ? new FirestoreServiceError(SEND_REFUSED_CODE, failure.message) : failure;
    }
}

export async function setSupportMessageStatus(messageId: string, status: SupportMessage['status']): Promise<void> {
    try {
        await confirmWrite(updateDoc(doc(db, COLLECTION_NAME, messageId), {status}));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to update the message');
    }
}

export async function deleteSupportMessage(messageId: string): Promise<void> {
    try {
        await confirmWrite(deleteDoc(doc(db, COLLECTION_NAME, messageId)));
    } catch (error: unknown) {
        throw mapToFirestoreServiceError(error, 'Failed to delete the message');
    }
}
