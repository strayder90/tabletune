import {beforeEach, describe, expect, test, vi} from 'vitest';
import type {DocumentReference, Query} from 'firebase/firestore';

import {watchBoth, watchFormattedDocument, watchFormattedDocuments} from '@/services/liveReads';

const mocks = vi.hoisted(() => ({onSnapshot: vi.fn()}));

vi.mock('firebase/firestore', () => mocks);

type Report = (snapshot: unknown) => void;

const TIME = {toDate: () => new Date('2026-06-10T12:00:00Z')};
const document = (id: string) => ({id, exists: () => true, data: () => ({id: 'conflicting-field', name: id, updatedAt: TIME}), metadata: {fromCache: false}});
const listOf = (ids: string[], fromCache = false, moves: [string, number, number][] = []) => ({
    docs: ids.map(document), metadata: {fromCache},
    docChanges: () => moves.map(([id, oldIndex, newIndex]) => ({doc: document(id), oldIndex, newIndex})),
});

describe('live reads', () => {
    const onValue = vi.fn();
    const onError = vi.fn();
    const stops = [vi.fn(), vi.fn()];
    /** What Firestore would call, by the order in which the listeners were started. */
    const reportTo = (index: number) => mocks.onSnapshot.mock.calls[index][2] as Report;
    const refuse = (index: number) => (mocks.onSnapshot.mock.calls[index][3] as Report)({code: 'permission-denied', message: 'No access.'});
    const watchList = () => watchFormattedDocuments(() => ({}) as Query, 'Failed to follow tables');

    beforeEach(() => {
        vi.resetAllMocks();
        mocks.onSnapshot.mockReturnValueOnce(stops[0]).mockReturnValueOnce(stops[1]);
    });

    test('skips what Firestore remembers while there is no connection, which can be an empty list', () => {
        watchList()(onValue, onError);

        reportTo(0)(listOf([], true));
        expect(onValue).not.toHaveBeenCalled();

        reportTo(0)(listOf(['T1']));
        expect(onValue).toHaveBeenCalledExactlyOnceWith([{id: 'T1', name: 'T1', updatedAt: '2026-06-10T12:00:00.000Z'}]);
    });

    test('works through the changed documents only, also those that came while the connection was lost', () => {
        watchList()(onValue, onError);
        reportTo(0)(listOf(['T1', 'T2', 'T3']));
        reportTo(0)(listOf(['T1', 'T2', 'T3', 'T4'], true, [['T4', -1, 3]]));
        reportTo(0)(listOf(['T4', 'T1', 'T2'], false, [['T3', 2, -1], ['T4', 2, 0], ['T2', 2, 2]]));

        const [[before], [after]] = onValue.mock.calls;

        expect(after.map(({id}: {id: string}) => id)).toEqual(['T4', 'T1', 'T2']);
        expect(before.map(({id}: {id: string}) => id)).toEqual(['T1', 'T2', 'T3']);
        expect(after[1]).toBe(before[0]);
        expect(after[2]).not.toBe(before[1]);
    });

    test('keeps offline changes private until the server confirms the list with metadata alone', () => {
        watchList()(onValue, onError);
        reportTo(0)(listOf(['old'], true));
        reportTo(0)(listOf(['T1']));
        reportTo(0)(listOf(['T2'], true, [['T1', 0, -1], ['T2', -1, 0]]));
        expect(onValue).toHaveBeenCalledTimes(1);
        reportTo(0)(listOf(['T2']));
        expect(onValue).toHaveBeenLastCalledWith([expect.objectContaining({id: 'T2'})]);
    });

    test('does not take a document for missing just because the device does not remember it', () => {
        watchFormattedDocument(() => ({}) as DocumentReference, 'Failed to follow event')(onValue, onError);

        reportTo(0)({...document('party'), exists: () => false, metadata: {fromCache: true}});
        expect(onValue).not.toHaveBeenCalled();
    });

    test('reports a document that was deleted as missing', () => {
        watchFormattedDocument(() => ({}) as DocumentReference, 'Failed to follow event')(onValue, onError);

        reportTo(0)(document('party'));
        reportTo(0)({...document('party'), exists: () => false});
        expect(onValue.mock.calls).toEqual([[expect.objectContaining({id: 'party'})], [null]]);
    });

    test('reports a refusal, also when the listener could not even start', async () => {
        watchList()(onValue, onError);
        refuse(0);
        expect(onError).toHaveBeenLastCalledWith(expect.objectContaining({code: 'permission-denied', message: 'Failed to follow tables: No access.'}));

        mocks.onSnapshot.mockReset().mockImplementation(() => { throw Object.assign(new Error('Bad query.'), {code: 'invalid-argument'}); });
        watchList()(onValue, onError);
        await vi.waitFor(() => expect(onError).toHaveBeenLastCalledWith(expect.objectContaining({code: 'invalid-argument'})));
    });

    test('joins two lists only when both are known, and gives up on both when one is refused', () => {
        watchBoth(watchList(), watchList())(onValue, onError);

        reportTo(0)(listOf(['lunch']));
        expect(onValue).not.toHaveBeenCalled();

        reportTo(1)(listOf(['party']));
        expect(onValue).toHaveBeenLastCalledWith([expect.objectContaining({id: 'lunch'}), expect.objectContaining({id: 'party'})]);

        refuse(1);
        expect(onError).toHaveBeenCalledTimes(1);
        expect(stops[0]).toHaveBeenCalled();
    });

    test('tells nobody about a start that failed when the page has already been left', async () => {
        mocks.onSnapshot.mockReset().mockImplementation(() => { throw new Error('closed'); });
        watchList()(onValue, onError)();
        await new Promise((resolve) => { setTimeout(resolve, 5); });
        expect(onError).not.toHaveBeenCalled();
    });
});
