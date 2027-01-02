// eslint-disable-next-line no-restricted-imports -- stands in for the library, and only tests load it
import {Timestamp} from 'firebase/firestore';

type Data = Record<string, unknown>;
type Filter = {kind: 'where'; field: string; op: string; value: unknown} | {kind: 'startAfter'; id: string}
    | {kind: 'orderBy'; field: string; direction: 'asc' | 'desc'} | {kind: 'limit'; most: number};

interface Reference {
    path: string;
    id: string;
}

interface Question {
    collection: string;
    filters: Filter[];
}

interface Stored {
    id: string;
    data: Data;
}

interface Follower {
    question: Question | Reference;
    onNext: (snapshot: unknown) => void;
    onError: (error: unknown) => void;
    /** What it was told last, or will be told next while reports are held back. */
    told: Stored[];
    waiting: (() => void)[];
}

const NOW = Symbol('time of the server');
const ADDED = Symbol('values added to a list');
/** The clock of the server is a day behind that of the device: whoever compares the two gets it wrong. */
const SERVER_IS_BEHIND_MS = 24 * 3_600_000;

const isReference = (target: Question | Reference): target is Reference => 'path' in target;

function plain(value: unknown): string | number {
    return value instanceof Timestamp ? value.toMillis() : value instanceof Date ? value.getTime() : value as string;
}

function matches({id, data}: Stored, {filters}: Question): boolean {
    return filters.every((filter) => {
        if (filter.kind !== 'where') return true;

        const value = filter.field === '__name__' ? id : data[filter.field];

        if (filter.op === '==') return value === filter.value;

        if (filter.op === 'in') return (filter.value as unknown[]).includes(value);

        if (value === undefined || value === null) return false;

        const [left, right] = [plain(value), plain(filter.value)];

        return filter.op === '>=' ? left >= right : filter.op === '<=' ? left <= right : filter.op === '<' ? left < right : left > right;
    });
}

const isAddition = (value: unknown): value is {[ADDED]: unknown[]} => typeof value === 'object' && value !== null && ADDED in value;

/** A list gets only what it does not hold yet, like the real one. */
function addTo(list: unknown, {[ADDED]: values}: {[ADDED]: unknown[]}): unknown[] {
    const known = (Array.isArray(list) ? list : []) as unknown[];
    const held = new Set(known.map((value) => JSON.stringify(value)));

    return [...known, ...values.filter((value) => !held.has(JSON.stringify(value)))];
}

const placeOf = (question: Question | Reference) => isReference(question) ? question.path.split('/')[0]! : question.collection;
const refuse = (code: string) => Object.assign(new Error(code), {code});

/**
 * A database in memory for tests that run a page with its real hooks and services. It accepts a save and reports it to the
 * listeners as two separate steps, like the real one, so that a test decides what the page knows at each moment:
 * `hold()` keeps every report back, `deliver()` lets the oldest one through and `release()` all of them.
 */
export function createFakeFirestore() {
    let stored = new Map<string, Data>();
    let clock = Date.now() - SERVER_IS_BEHIND_MS;
    let isHeld = false;
    let nextId = 0;
    /** Why every question is refused, and why every save is. */
    let refusal: string | null = null;
    let saveRefusal: string | null = null;
    /** The one collection that is refused, if it is not all of them. */
    let refusedPlace: string | undefined;
    const refusesRead = (place: string) => refusal && (!refusedPlace || place === refusedPlace);
    /** Runs after the database has accepted a save and before the device hears of it. */
    let onAccepted: (() => void | Promise<void>) | null = null;
    const reads: string[] = [];
    const followers = new Set<Follower>();

    function answer(target: Question | Reference): Stored[] {
        if (isReference(target)) {
            const data = stored.get(target.path);

            return data ? [{id: target.id, data}] : [];
        }

        const orders = target.filters.filter((filter) => filter.kind === 'orderBy');
        const most = target.filters.find((filter) => filter.kind === 'limit')?.most;
        const range = target.filters.find((filter) => filter.kind === 'where' && ['>=', '<=', '<', '>'].includes(filter.op));
        const order = range && 'field' in range ? range.field : null;
        const after = target.filters.find((filter) => filter.kind === 'startAfter')?.id;

        /** Like the real one: whoever lacks the field is left out, and equals stand in the order of their ids, in the same direction. */
        const inOrder = (a: Stored, b: Stored): number => {
            for (const {field, direction} of [...orders, {field: '__name__', direction: orders.at(-1)!.direction}]) {
                const [left, right] = [a, b].map(({id, data}) => field === '__name__' ? id : plain(data[field])) as [string, string];

                if (left !== right) return (left < right ? -1 : 1) * (direction === 'desc' ? -1 : 1);
            }

            return 0;
        };
        const found = [...stored].filter(([path]) => path.startsWith(`${target.collection}/`))
            .map(([path, data]) => ({id: path.split('/')[1]!, data}))
            .filter((item) => matches(item, target) && orders.every(({field}) => item.data[field] !== undefined));

        if (orders.length) return found.sort(inOrder).slice(0, most);

        return found.sort((a, b) => (order ? String(plain(a.data[order])).localeCompare(String(plain(b.data[order]))) : 0) || (a.id < b.id ? -1 : 1))
            .filter((_item, index, all) => index > all.findIndex(({id}) => id === after))
            .slice(0, most);
    }

    const documentOf = ({id, data}: Stored) => ({id, exists: () => true, data: () => ({...data}), metadata: {fromCache: false}});
    const documentAt = (reference: Reference) => {
        const [found] = answer(reference);

        return found ? documentOf(found) : {id: reference.id, exists: () => false, data: () => undefined, metadata: {fromCache: false}};
    };

    function changesBetween(before: Stored[], after: Stored[]) {
        const row = before.map(({id}) => id);
        const changes: {doc: unknown; oldIndex: number; newIndex: number}[] = [];

        for (const item of before) {
            if (after.some(({id}) => id === item.id)) continue;
            const oldIndex = row.indexOf(item.id);

            row.splice(oldIndex, 1);
            changes.push({doc: documentOf(item), oldIndex, newIndex: -1});
        }

        after.forEach((item, newIndex) => {
            if (before.some(({id, data}) => id === item.id && data === item.data)) return;
            const oldIndex = row.indexOf(item.id);

            if (oldIndex !== -1) row.splice(oldIndex, 1);
            row.splice(newIndex, 0, item.id);
            changes.push({doc: documentOf(item), oldIndex, newIndex});
        });

        return changes;
    }

    function report(follower: Follower): void {
        const [before, after] = [follower.told, answer(follower.question)];

        follower.told = after;
        const tell = isReference(follower.question)
            ? {...(after[0] ? documentOf(after[0]) : {id: follower.question.id, exists: () => false, data: () => undefined}), metadata: {fromCache: false}}
            : {docs: after.map(documentOf), docChanges: () => changesBetween(before, after), metadata: {fromCache: false}};

        follower.waiting.push(() => follower.onNext(tell));

        if (!isHeld) flush(follower);
    }

    function flush(follower: Follower): void {
        for (const tell of follower.waiting.splice(0)) if (followers.has(follower)) tell();
    }

    /** One accepted save: everything in it at once, with one time of the server. */
    function commit(changes: ReadonlyMap<string, Data | null>): void {
        for (const [path, data] of changes) {
            const missing = Object.entries(data ?? {}).find(([, value]) => value === undefined);

            if (missing) throw new Error(`Unsupported field value: undefined (${path}, ${missing[0]})`);
        }
        clock += 1_000;
        stored = new Map(stored);

        for (const [path, data] of changes) {
            if (data) {
                const before = stored.get(path);

                stored.set(path, Object.fromEntries(Object.entries(data).map(([key, value]) => [
                    key, value === NOW ? Timestamp.fromMillis(clock) : isAddition(value) ? addTo(before?.[key], value) : value,
                ])));
            } else {
                stored.delete(path);
            }
        }

        for (const follower of followers) {
            const after = answer(follower.question);

            if (after.length !== follower.told.length || after.some(({data}, index) => data !== follower.told[index]!.data)) report(follower);
        }
    }

    const put = (path: string, data: Data | null) => commit(new Map([[path, data]]));
    const collection = (_db: unknown, name: string): Question => ({collection: name, filters: []});
    const doc = (parent: Question | object, name?: string, id?: string): Reference => {
        const [place, key] = name === undefined ? [(parent as Question).collection, `new-${nextId += 1}`] : id === undefined ? [(parent as Question).collection, name] : [name, id];

        return {path: `${place}/${key}`, id: key};
    };
    const getDocs = async (target: Question) => {
        if (refusal && refusesRead(target.collection)) throw refuse(refusal);

        reads.push(target.collection);
        const docs = answer(target).map((item) => ({...documentOf(item), ref: {path: `${target.collection}/${item.id}`, id: item.id}}));

        return {docs, empty: !docs.length, size: docs.length, metadata: {fromCache: false}};
    };
    const getDoc = async (reference: Reference) => {
        if (refusal && refusesRead(reference.path.split('/')[0]!)) throw refuse(refusal);

        reads.push(reference.path);

        return documentAt(reference);
    };

    async function runTransaction<T>(_db: unknown, run: (transaction: unknown) => Promise<T>): Promise<T> {
        if (saveRefusal) throw refuse(saveRefusal);

        // Without an answer the library runs the whole transaction again, although the first one may have been accepted.
        for (let lost = 0; ;) {
            const start = stored;
            const seen = new Set<string>();
            const changes = new Map<string, Data | null>();
            const result = await run({
                get: async (reference: Reference) => {
                    seen.add(reference.path);

                    return documentAt(reference);
                },
                set: ({path}: Reference, data: Data) => { changes.set(path, data); },
                update: ({path}: Reference, data: Data) => {
                    if (!start.has(path) && !changes.has(path)) throw refuse('not-found');

                    changes.set(path, {...start.get(path), ...changes.get(path), ...data});
                },
                delete: ({path}: Reference) => { changes.set(path, null); },
            });

            if ([...seen].some((path) => stored.get(path) !== start.get(path))) continue;

            commit(changes);

            try {
                await onAccepted?.();
            } catch (error: unknown) {
                if ((error as {code?: string}).code === 'unavailable' && (lost += 1) < 5) continue;

                throw error;
            }

            return result;
        }
    }

    return {
        /** Stands in for `firebase/firestore`. */
        sdk: {
            collection, doc, getDoc, getDocs, getDocsFromServer: getDocs, runTransaction,
            query: (target: Question, ...filters: Filter[]): Question => ({...target, filters: [...target.filters, ...filters]}),
            where: (field: string, op: string, value: unknown): Filter => ({kind: 'where', field, op, value}),
            orderBy: (field: string, direction: 'asc' | 'desc' = 'asc'): Filter => ({kind: 'orderBy', field, direction}),
            limit: (most: number): Filter => ({kind: 'limit', most}),
            startAfter: (last: {id: string}): Filter => ({kind: 'startAfter', id: last.id}),
            documentId: () => '__name__',
            serverTimestamp: () => NOW,
            arrayUnion: (...values: unknown[]) => ({[ADDED]: values}),
            getCountFromServer: async (target: Question) => {
                if (refusal) throw refuse(refusal);

                return {data: () => ({count: answer(target).length})};
            },
            addDoc: async (target: Question, data: Data) => {
                if (saveRefusal) throw refuse(saveRefusal);

                const reference = doc(target);

                put(reference.path, data);

                return reference;
            },
            setDoc: async ({path}: Reference, data: Data, options?: {merge?: boolean}) => {
                if (saveRefusal) throw refuse(saveRefusal);

                put(path, options?.merge ? {...stored.get(path), ...data} : data);
            },
            updateDoc: async ({path}: Reference, data: Data) => {
                if (saveRefusal) throw refuse(saveRefusal);

                put(path, {...stored.get(path), ...data});
            },
            deleteDoc: async ({path}: Reference) => {
                if (saveRefusal) throw refuse(saveRefusal);

                put(path, null);
            },
            writeBatch: () => {
                const changes = new Map<string, Data | null>();

                return {
                    set: ({path}: Reference, data: Data) => { changes.set(path, data); },
                    update: ({path}: Reference, data: Data) => {
                        if (!stored.has(path) && !changes.has(path)) throw refuse('not-found');

                        changes.set(path, {...stored.get(path), ...changes.get(path), ...data});
                    },
                    delete: ({path}: Reference) => { changes.set(path, null); },
                    commit: async () => {
                        if (saveRefusal) throw refuse(saveRefusal);

                        commit(changes);
                    },
                };
            },
            onSnapshot: (question: Question | Reference, _options: unknown, onNext: Follower['onNext'], onError: Follower['onError']) => {
                const follower: Follower = {question, onNext, onError, told: [], waiting: []};

                followers.add(follower);
                queueMicrotask(() => {
                    if (!followers.has(follower)) return;

                    if (!refusal || !refusesRead(placeOf(question))) {
                        report(follower);

                        return;
                    }

                    followers.delete(follower);
                    onError(refuse(refusal));
                });

                return () => { followers.delete(follower); };
            },
        },
        /** Writes past the app, like a colleague on another device. */
        colleague: {
            save: (path: string, changes: Data) => put(path, {createdAt: NOW, ...stored.get(path), ...changes, updatedAt: NOW}),
            remove: (path: string) => put(path, null),
        },
        read: (path: string) => stored.get(path),
        list: (name: string) => answer({collection: name, filters: []}).map(({id, data}): Data => ({id, ...data})),
        /** What was asked with plain reads since the last call. */
        takeReads: () => reads.splice(0),
        hold: () => { isHeld = true; },
        /** The oldest report that every listener still waits for. */
        deliver: () => {
            for (const follower of [...followers]) follower.waiting.shift()?.();
        },
        /** Only what is true now, as when several changes reach a listener as one. */
        releaseNewest: () => {
            isHeld = false;

            for (const follower of [...followers]) {
                follower.waiting.splice(0, follower.waiting.length - 1);
                flush(follower);
            }
        },
        release: () => {
            isHeld = false;

            for (const follower of [...followers]) flush(follower);
        },
        /** Every question and every save is refused from now on, and every listener ends. With a collection: only the questions to that one. */
        refuseAll: (code: string, place?: string) => {
            refusal = code;
            refusedPlace = place;

            if (!place) saveRefusal = code;

            for (const follower of [...followers]) {
                if (!refusesRead(placeOf(follower.question))) continue;

                followers.delete(follower);
                follower.onError(refuse(code));
            }
        },
        refuseSaves: (code: string | null) => { saveRefusal = code; },
        /** The same for every question. Listeners that are running stay. */
        refuseReads: (code: string | null) => {
            refusal = code;
            refusedPlace = undefined;
        },
        whenAccepted: (run: typeof onAccepted) => { onAccepted = run; },
    };
}

export type FakeFirestore = ReturnType<typeof createFakeFirestore>;
