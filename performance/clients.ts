import {AsyncLocalStorage} from 'node:async_hooks';

import {deleteApp, initializeApp} from 'firebase/app';
import {connectAuthEmulator, getAuth, signInWithEmailAndPassword} from 'firebase/auth';
import {connectFirestoreEmulator, disableNetwork, enableNetwork, initializeFirestore, terminate, type Firestore, type Transaction} from 'firebase/firestore';

import type {Account} from '../e2e/organization';
import {toStoredLogin} from '@/utils/teamLogin';

import {chooseTarget} from './target';

/** The person whose turn it is. The services of the app know only one database, so it is swapped underneath them. */
const signedIn = new AsyncLocalStorage<Client>();

export interface Client {
    db: Firestore;
    /** What the transactions of this person needed. */
    work: {attempts: number; reads: number};
    /** Runs services of the app as this person, with the security rules applied. */
    as: <T>(action: () => Promise<T>) => Promise<T>;
    goOffline: () => Promise<void>;
    goOnline: () => Promise<void>;
    renewLogin: () => Promise<unknown>;
    close: () => Promise<void>;
}

let opened = 0;

export async function connect({email, password}: Pick<Account, 'email' | 'password'>): Promise<Client> {
    const {projectId, apiKey, isLocal} = chooseTarget(process.env);
    const app = initializeApp({projectId, apiKey}, 'person' + opened++);
    const auth = getAuth(app);

    if (isLocal) connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true});
    const db = initializeFirestore(app, {});

    if (isLocal) connectFirestoreEmulator(db, '127.0.0.1', 8080);
    await signInWithEmailAndPassword(auth, toStoredLogin(email), password);
    const client: Client = {
        db, work: {attempts: 0, reads: 0},
        as: (action) => signedIn.run(client, action),
        goOffline: () => disableNetwork(db),
        goOnline: () => enableNetwork(db),
        renewLogin: () => auth.currentUser!.getIdToken(true),
        close: async () => {
            await terminate(db);
            await deleteApp(app);
        },
    };

    return client;
}

function current(): Client {
    const client = signedIn.getStore();

    if (!client) throw new Error('A service ran outside of client.as()');

    return client;
}

/** Stands in for `@/firebase/firebase`. */
export const firebaseOfCurrentPerson = {
    get db() {
        return current().db;
    },
};

/** Stands in for `firebase/firestore`: the same, except that transactions are counted. */
export function countTransactions<T extends typeof import('firebase/firestore')>(sdk: T): T {
    const runTransaction: T['runTransaction'] = (db, update, options) => {
        const {work} = current();

        return sdk.runTransaction(db, (transaction) => {
            work.attempts++;

            return update(new Proxy(transaction, {
                get(target, key: keyof Transaction) {
                    if (key === 'get') work.reads++;
                    const member = target[key];

                    return typeof member === 'function' ? member.bind(target) : member;
                },
            }));
        }, options);
    };

    return {...sdk, runTransaction};
}
