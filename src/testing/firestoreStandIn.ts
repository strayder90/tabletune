import type {FakeFirestore} from '@/testing/fakeFirestore';

type Sdk = FakeFirestore['sdk'];

/** Where a suite keeps its database, so that each test can start with a new one. Made with `vi.hoisted`. */
interface FirestoreWorld {
    db: unknown;
}

const ANSWERED_AT_ONCE = [
    'collection', 'doc', 'getDoc', 'getDocs', 'getDocsFromServer', 'getCountFromServer', 'query', 'where', 'orderBy', 'limit', 'startAfter', 'documentId',
    'serverTimestamp', 'arrayUnion', 'onSnapshot',
] as const satisfies readonly (keyof Sdk)[];
const SAVES = ['runTransaction', 'addDoc', 'setDoc', 'updateDoc', 'deleteDoc'] as const satisfies readonly (keyof Sdk)[];

/** Long enough for a page to show that it is saving, which some of them wait for before they close a form. No network answers sooner. */
const SAVE_MS = 5;

const answer = () => new Promise((resolve) => { setTimeout(resolve, SAVE_MS); });

/**
 * The library with the database in memory behind it. `vi.mock` runs before the imports of a suite, so load this inside of it:
 *
 *     vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
 */
export async function standIn(importOriginal: () => Promise<unknown>, world: FirestoreWorld): Promise<Record<string, unknown>> {
    const call = (name: keyof Sdk, args: unknown[]) => ((world.db as FakeFirestore).sdk[name] as (...all: unknown[]) => unknown)(...args);

    async function save(run: () => unknown) {
        try {
            return await run();
        } finally {
            await answer();
        }
    }

    return {
        ...await importOriginal() as Record<string, unknown>,
        ...Object.fromEntries(ANSWERED_AT_ONCE.map((name) => [name, (...args: unknown[]) => call(name, args)])),
        ...Object.fromEntries(SAVES.map((name) => [name, (...args: unknown[]) => save(() => call(name, args))])),
        writeBatch: (...args: unknown[]) => {
            const batch = call('writeBatch', args) as ReturnType<Sdk['writeBatch']>;

            return {...batch, commit: () => save(batch.commit)};
        },
    };
}
