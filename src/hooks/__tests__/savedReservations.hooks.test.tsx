/**
 * What the pages know of a booking from the moment the database accepts it. Only the database is a double: hooks, listeners,
 * query cache and transactions are the real ones, and every test decides when a listener hears of a change.
 */
import {act, renderHook} from '@testing-library/react';
import {Timestamp} from 'firebase/firestore';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useDeleteEvent} from '@/hooks/events.hooks';
import {closeLiveQueries, LISTEN_AGAIN_MS, LISTEN_ON_MS, LISTENER_SILENT_MS} from '@/hooks/liveQuery';
import {REPORT_LATE_MS} from '@/hooks/showingSaved';
import {
    useCreateReservationWithTableAssignment, useCreateServiceReservation, useDeleteReservation, useFreeTable, useReservation, useReservationsByEvent,
    useReservationsByEvents, useScheduleReservations, useServiceReservations, useUpdateReservation, useUpdateServiceReservation,
} from '@/hooks/reservations.hooks';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import type {CreateReservationInput, CreateServiceReservationInput, ScheduleReservation} from '@/types/firestore';
import {addLocalDays} from '@/utils/venue-time';
import {deriveTableStatusMap} from '@modules/floorEditor/utils/tableUtils';

import {createTestContext} from './testUtils';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;

vi.mock('firebase/firestore', async (importOriginal) => ({
    ...await importOriginal<typeof import('firebase/firestore')>(),
    ...Object.fromEntries(['collection', 'doc', 'getDoc', 'getDocs', 'getDocsFromServer', 'runTransaction', 'query', 'where', 'orderBy', 'limit', 'documentId',
        'serverTimestamp', 'addDoc', 'setDoc', 'updateDoc', 'deleteDoc', 'writeBatch', 'onSnapshot'].map((name) =>
        [name, (...args: unknown[]) => ((world.db as FakeFirestore).sdk as Record<string, (...all: unknown[]) => unknown>)[name]!(...args)])),
}));
vi.mock('@/hooks/useEventVisibility', () => ({useEventVisibility: () => ({hidesDrafts: false, isResolved: true})}));

const HOUR = 3_600_000;
const today = () => new Date().toISOString().slice(0, 10);
const inHours = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

function dinner(changes: Partial<CreateServiceReservationInput> = {}): CreateServiceReservationInput {
    return {
        organizationId: 'org', venueId: 'venue', tableId: 't1', guestId: 'ada', guestName: {firstName: 'Ada', lastName: 'Guest'}, guestsCount: 2,
        serviceDate: today(), startsAt: inHours(0), endsAt: inHours(2), status: 'confirmed', createdBy: 'maria', reservedBy: 'maria', notes: '', ...changes,
    } as CreateServiceReservationInput;
}

const party = (changes: Partial<CreateReservationInput> = {}): CreateReservationInput => ({
    organizationId: 'org', venueId: 'venue', eventId: 'jazz', tableId: 't1', guestId: 'eve', guestsCount: 2, status: 'confirmed', date: today(), time: '20:00',
    createdBy: 'maria', notes: '', ...changes,
} as CreateReservationInput);

describe('a booking that this device saves', () => {
    let context: ReturnType<typeof createTestContext>;

    /** Lets the time pass, and then what came of it reach the page. */
    const settle = (milliseconds: number = 0) => act(async () => {
        await vi.advanceTimersByTimeAsync(milliseconds);
        await vi.advanceTimersByTimeAsync(1);
    });
    const show = <T,>(hook: () => T) => renderHook(hook, {wrapper: context.Wrapper});
    const useFloor = (from: string = today(), through: string = today(), venueId: string = 'venue', organizationId: string = 'org') =>
        useScheduleReservations(organizationId, venueId, from, through, {context: {kind: 'service'}});
    const useSaves = () => ({
        create: useCreateServiceReservation(), createForEvent: useCreateReservationWithTableAssignment(), update: useUpdateServiceReservation(),
        updateForEvent: useUpdateReservation(), free: useFreeTable(), remove: useDeleteReservation(),
    });
    const statusOf = (bookings: ScheduleReservation[] | undefined) => bookings && deriveTableStatusMap(bookings as never, true);

    /** Books past the app, so that every listener knows of it. */
    function stored(id: string, changes: Record<string, unknown> = {}) {
        const {startsAt, endsAt, ...rest} = {...dinner(), ...changes};

        db().colleague.save(`reservations/${id}`, {...rest, bookingType: 'service', startsAt: Timestamp.fromDate(new Date(startsAt as string)), endsAt: Timestamp.fromDate(new Date(endsAt as string))});
    }

    /** The floor of tonight and the hooks that save, with every status its tables had on the way. */
    async function openFloor() {
        const seen: unknown[] = [];
        const page = show(() => {
            const floor = useFloor();
            const status = floor.isError ? 'failed' : statusOf(floor.data);

            if (JSON.stringify(status) !== JSON.stringify(seen.at(-1))) seen.push(status);

            return {floor, status, ...useSaves()};
        });

        await settle();

        return {page, seen, now: () => page.result.current};
    }

    beforeEach(() => {
        vi.useFakeTimers({now: new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00Z`)});
        world.db = createFakeFirestore();
        context = createTestContext();
        db().colleague.save('venues/venue', {organizationId: 'org', timeZone: 'UTC', name: 'Venue'});

        for (const id of ['t1', 't2']) db().colleague.save(`tables/${id}`, {venueId: 'venue', capacity: 4, label: id});
        db().colleague.save('events/jazz', {organizationId: 'org', venueId: 'venue', status: 'confirmed', startDate: `${today()}T19:00:00`, endDate: `${today()}T23:30:00`});
    });

    afterEach(() => {
        closeLiveQueries(context.queryClient);
        vi.useRealTimers();
    });

    test('is there before its listener reports it, and once afterwards, without a read', async () => {
        const {now, seen} = await openFloor();

        expect(now().status).toEqual({});
        db().hold();
        db().takeReads();
        await act(() => now().create.mutateAsync(dinner()));

        // The save has returned, so the page announces it. In the same drawing the table is taken.
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
        expect(now().floor.data).toEqual([expect.objectContaining({bookingType: 'service', guestName: {firstName: 'Ada', lastName: 'Guest'}, guestsCount: 2})]);
        expect(db().takeReads()).toEqual(['reservations']);

        db().release();
        await settle(REPORT_LATE_MS);
        expect(now().floor.data).toHaveLength(1);
        // Its times are now those of the server.
        expect(Date.parse(now().floor.data![0]!.updatedAt)).toBeLessThan(Date.now() - 12 * HOUR);
        expect(seen).toEqual([{}, {t1: 'reserved'}]);
        expect(db().takeReads()).toEqual([]);
    });

    test('is a guest who comes in late: the table is theirs from now on, not free because the hour of the booking is over', async () => {
        stored('late', {tableId: null, status: 'waiting', startsAt: inHours(-1.5), endsAt: inHours(0.5)});
        const {now} = await openFloor();

        db().hold();
        const [startsAt, endsAt] = [inHours(0), inHours(2)];

        await act(() => now().update.mutateAsync({reservationId: 'late', data: {tableId: 't1', status: 'confirmed', startsAt, endsAt},
            assignExisting: {organizationId: 'org', venueId: 'venue', originalTableId: null}}));
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
        expect(now().floor.data![0]).toMatchObject({startsAt, endsAt});
    });

    test('reaches each page that holds it, joins it at its place, and stays away from all others', async () => {
        const tomorrow = addLocalDays(today(), 1);

        stored('zoe', {guestId: 'zoe', tableId: 't2'});
        stored('next', {serviceDate: tomorrow, startsAt: inHours(24), endsAt: inHours(26), tableId: 't2'});
        db().colleague.save('reservations/eve', party({tableId: 't2', time: '20:00'}) as never);
        const pages = show(() => ({
            tonight: useFloor(), days: useFloor(addLocalDays(today(), -2), addLocalDays(today(), 2)), all: useScheduleReservations('org', 'venue', today(), tomorrow),
            list: useServiceReservations('org', 'venue', today(), today()), tomorrow: useFloor(tomorrow, tomorrow),
            elsewhere: useFloor(today(), today(), 'other venue'), others: useFloor(today(), today(), 'venue', 'other org'),
            jazz: useReservationsByEvent('jazz', 'org'), jazzTonight: useScheduleReservations('org', 'venue', today(), today(), {context: {kind: 'event', eventId: 'jazz'}}),
            events: useReservationsByEvents(['jazz', 'rock'], 'org'), detail: useReservation('zoe'), notYet: useFloor('', ''), saves: useSaves(),
        }));
        const ids = () => Object.fromEntries((['tonight', 'days', 'all', 'list', 'tomorrow', 'elsewhere', 'others', 'jazz', 'jazzTonight'] as const)
            .map((name) => [name, pages.result.current[name].data?.map(({id}) => id)]));

        await settle();
        const before = pages.result.current.days.data!;
        const kept = [...before];

        db().hold();
        await act(() => pages.result.current.saves.create.mutateAsync(dinner()));
        await settle();
        const id = db().list('reservations').map((item) => item['id'] as string).find((item) => item.startsWith('new-'))!;

        expect(ids()).toEqual({
            tonight: [id, 'zoe'], days: [id, 'zoe', 'next'], all: [id, 'zoe', 'next', 'eve'], list: [id, 'zoe'],
            tomorrow: ['next'], elsewhere: [], others: [], jazz: ['eve'], jazzTonight: ['eve'],
        });
        expect(pages.result.current.detail.data).toMatchObject({id: 'zoe'});
        // Nobody asked for this list yet, so nobody knows what is in it.
        expect(pages.result.current.notYet.data).toBeUndefined();
        // The list of before is left alone.
        expect(pages.result.current.days.data!.slice(1)).toEqual(kept);
        expect(before).toEqual(kept);

        await act(() => pages.result.current.saves.createForEvent.mutateAsync(party({tableId: 't1', guestId: 'eva'})));
        await act(() => pages.result.current.saves.updateForEvent.mutateAsync({reservationId: 'eve', data: {status: 'checked_in'}}));
        await settle();
        expect(pages.result.current.events).toEqual([expect.objectContaining({id: 'eve', status: 'checked_in'}), expect.objectContaining({guestId: 'eva', status: 'confirmed'})]);
        expect(pages.result.current.jazz.data).toEqual(pages.result.current.events);
        expect(pages.result.current.jazzTonight.data).toEqual(pages.result.current.events);
        // Whoever did not change is the same object, so that a page draws only what is new.
        const [saved, zoe, next] = pages.result.current.days.data!;

        await act(() => pages.result.current.saves.update.mutateAsync({reservationId: id, data: {status: 'checked_in'}}));
        await settle();
        expect(pages.result.current.days.data![0]).not.toBe(saved);
        expect(pages.result.current.days.data![1]).toBe(zoe);
        expect(pages.result.current.days.data![2]).toBe(next);
        const waiting = ids();

        db().release();
        await settle();
        expect(ids()).toEqual(waiting);
    });

    test('moves both tables in one step, and the table that is left stays with whoever else booked it', async () => {
        stored('ada');
        stored('bob', {guestId: 'bob', startsAt: inHours(3), endsAt: inHours(4)});
        const {now, seen} = await openFloor();

        db().hold();
        await act(() => now().update.mutateAsync({reservationId: 'ada', data: {tableId: 't2', status: 'checked_in'}}));
        await settle();
        expect(seen.at(-1)).toEqual({t1: 'reserved', t2: 'occupied'});
        await act(() => now().update.mutateAsync({reservationId: 'bob', data: {tableId: 't2'}}));
        await settle();
        db().release();
        await settle();
        expect(seen).toEqual([{t1: 'reserved'}, {t1: 'reserved', t2: 'occupied'}, {t2: 'occupied'}]);
    });

    test('leaves the day it was on and appears on the one it was moved to', async () => {
        const tomorrow = addLocalDays(today(), 1);

        stored('ada');
        const pages = show(() => ({tonight: useFloor(), tomorrow: useFloor(tomorrow, tomorrow), ...useSaves()}));

        await settle();
        db().hold();
        await act(() => pages.result.current.update.mutateAsync({reservationId: 'ada', data: {serviceDate: tomorrow, startsAt: inHours(24), endsAt: inHours(26)}}));
        await settle();
        expect(pages.result.current.tonight.data).toEqual([]);
        expect(pages.result.current.tomorrow.data).toEqual([expect.objectContaining({id: 'ada', serviceDate: tomorrow})]);
        db().release();
        await settle();
        expect(pages.result.current.tonight.data).toEqual([]);
        expect(pages.result.current.tomorrow.data).toHaveLength(1);
    });

    test.each([
        ['guests who sat there have left', 'checked_in', 'free', 'completed'],
        ['guests who have not come wait again', 'confirmed', 'free', 'waiting'],
        ['a booking is deleted', 'confirmed', 'remove', undefined],
    ] as const)('gives its table back at once when %s, and an older report does not take it again', async (_what, status, action, left) => {
        stored('ada', {status});
        const {now, seen} = await openFloor();

        db().hold();
        // A colleague's change to another booking, reported later than it happened: it still knows of the old state.
        stored('zoe', {tableId: 't2', guestId: 'zoe'});
        await act(() => now()[action].mutateAsync('ada'));
        await settle();
        expect(now().status).toEqual({});
        expect(now().floor.data?.map((item) => item.status)).toEqual(left ? [left] : []);

        act(() => db().deliver());
        await settle();
        expect(now().status).toEqual({t2: 'reserved'});
        db().release();
        await settle();
        expect(now().status).toEqual({t2: 'reserved'});
        expect(seen.slice(1)).toEqual([{}, {t2: 'reserved'}]);
    });

    test('follows the last of several quick saves, whatever order the reports come in', async () => {
        for (const id of ['ada', 'bob']) stored(id, {tableId: null, status: 'waiting', guestId: id});
        const {now, seen} = await openFloor();
        const assign = (reservationId: string, tableId: string) => now().update.mutateAsync({reservationId, data: {tableId, status: 'confirmed'}});

        db().hold();
        await act(() => Promise.all([assign('ada', 't1'), assign('bob', 't2')]));
        await settle();
        expect(now().status).toEqual({t1: 'reserved', t2: 'reserved'});

        await act(() => now().free.mutateAsync('bob'));
        await act(() => assign('ada', 't2'));
        await settle();
        expect(now().status).toEqual({t2: 'reserved'});

        // Four saves, four reports. Each of them but the last is older than what the page shows.
        for (let report = 0; report < 4; report += 1) {
            act(() => db().deliver());
            await settle();
            expect(now().status).toEqual({t2: 'reserved'});
        }
        expect(seen.at(-1)).toEqual({t2: 'reserved'});
    });

    test('is deleted right after it was made: no report of the first save brings it back', async () => {
        const {now} = await openFloor();

        db().hold();
        const id = await act(() => now().create.mutateAsync(dinner()));

        await act(() => now().remove.mutateAsync(id));
        await settle();
        expect(now().status).toEqual({});
        act(() => db().deliver());
        await settle();
        expect(now().status).toEqual({});
        db().release();
        await settle();
        expect(now().floor.data).toEqual([]);
    });

    test('that was reported before the save itself returned is there once, and what a colleague made of it meanwhile counts', async () => {
        const {now} = await openFloor();

        db().whenAccepted(async () => {
            const id = db().list('reservations')[0]!['id'] as string;

            db().colleague.save(`reservations/${id}`, {status: 'checked_in'});
        });
        await act(() => now().create.mutateAsync(dinner()));
        await settle();
        expect(now().status).toEqual({t1: 'occupied'});
        expect(now().floor.data).toHaveLength(1);
    });

    test('is changed by a colleague before this device has heard of its own save', async () => {
        stored('ada', {tableId: null, status: 'waiting'});
        const {now} = await openFloor();

        db().hold();
        await act(() => now().update.mutateAsync({reservationId: 'ada', data: {tableId: 't1', status: 'confirmed'}}));
        db().colleague.save('reservations/ada', {tableId: 't2', status: 'checked_in'});
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});

        // Both changes reach the listener as one.
        act(() => db().releaseNewest());
        await settle();
        expect(now().status).toEqual({t2: 'occupied'});
        db().colleague.remove('reservations/ada');
        await settle();
        expect(now().status).toEqual({});
    });

    test('is deleted by a colleague before any report: the booking is read once, and the table is free again', async () => {
        const {now} = await openFloor();

        db().hold();
        const id = await act(() => now().create.mutateAsync(dinner()));

        db().colleague.remove(`reservations/${id}`);
        act(() => db().releaseNewest());
        await settle();
        // Nobody can tell yet whether this list is older than the booking or newer.
        expect(now().status).toEqual({t1: 'reserved'});
        db().takeReads();
        await settle(REPORT_LATE_MS);
        expect(now().status).toEqual({});
        expect(db().takeReads()).toEqual([`reservations/${id}`]);
        await settle(REPORT_LATE_MS * 100);
        expect(db().takeReads()).toEqual([]);
    });

    test('keeps being shown while the listener stays silent, with a few reads at most, and never outlives the next report', async () => {
        const {now} = await openFloor();

        db().hold();
        const id = await act(() => now().create.mutateAsync(dinner()));

        db().takeReads();
        await settle(REPORT_LATE_MS);
        db().colleague.save(`reservations/${id}`, {tableId: 't2'});
        await settle(REPORT_LATE_MS * 2);
        // The second look at the booking finds what the colleague changed.
        expect(now().status).toEqual({t2: 'reserved'});
        await settle(REPORT_LATE_MS * 100);
        expect(db().takeReads().length).toBeLessThanOrEqual(4);
        expect(now().status).toEqual({t2: 'reserved'});
        db().colleague.remove(`reservations/${id}`);
        act(() => db().releaseNewest());
        await settle();
        expect(now().status).toEqual({});
    });

    test('leaves nothing behind when the database refuses it, also when others are saved at the same time', async () => {
        stored('zoe', {tableId: 't2', guestId: 'zoe'});
        const {now, seen} = await openFloor();
        const seated = dinner({tableId: 't2', guestId: 'bob'});

        db().hold();
        await act(async () => {
            const results = await Promise.allSettled([now().create.mutateAsync(dinner()), now().create.mutateAsync(seated)]);

            expect(results.map(({status}) => status)).toEqual(['fulfilled', 'rejected']);
        });
        await settle();
        expect(now().status).toEqual({t1: 'reserved', t2: 'reserved'});
        expect(now().floor.data).toHaveLength(2);
        db().release();
        await settle();
        expect(now().floor.data).toHaveLength(2);
        expect(seen).toEqual([{t2: 'reserved'}, {t1: 'reserved', t2: 'reserved'}]);
    });

    test('that nobody can say was saved is reported as failed, and shows as soon as a listener knows of it', async () => {
        const {now} = await openFloor();

        db().hold();
        db().whenAccepted(() => {
            db().refuseSaves('unavailable');
            db().refuseReads('unavailable');
            throw Object.assign(new Error('The line broke'), {code: 'unavailable'});
        });
        await act(() => expect(now().create.mutateAsync(dinner())).rejects.toMatchObject({code: 'unconfirmed'}));
        await settle();
        expect(now().status).toEqual({});
        db().release();
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
        expect(now().floor.data).toHaveLength(1);
    });

    test('is on the pages that were left before: at once where a listener still runs, and where it has ended', async () => {
        for (const away of [0, LISTEN_ON_MS * 2]) {
            const before = show(() => useFloor());

            await settle();
            expect(statusOf(before.result.current.data)).toEqual({});
            before.unmount();
            await settle(away);
            const saves = show(useSaves);

            db().hold();
            const id = await act(() => saves.result.current.create.mutateAsync(dinner()));
            const floor = show(() => useFloor());

            expect(statusOf(floor.result.current.data)).toEqual({t1: 'reserved'});
            await settle();
            expect(statusOf(floor.result.current.data)).toEqual({t1: 'reserved'});
            db().release();
            await settle();
            expect(statusOf(floor.result.current.data)).toEqual({t1: 'reserved'});
            await act(() => saves.result.current.remove.mutateAsync(id));
            await settle();
            floor.unmount();
        }
    });

    test('is in a list that was asked for before the save and answered after it', async () => {
        const {sdk} = db();
        const ask = sdk.getDocsFromServer;
        let answerNow!: () => void;

        db().hold();
        const {now} = await openFloor();

        sdk.getDocsFromServer = async (question) => {
            const answer = await ask(question);

            await new Promise<void>((resolve) => { answerNow = resolve; });

            return answer;
        };
        // The listener says nothing, so the page asks. The answer is on its way when the table is booked.
        await settle(LISTENER_SILENT_MS);
        sdk.getDocsFromServer = ask;
        await act(() => now().create.mutateAsync(dinner()));
        expect(now().floor.data).toBeUndefined();
        answerNow();
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
    });

    test('is not shown any more once access is lost, and the page says so', async () => {
        const {now} = await openFloor();

        db().hold();
        await act(() => now().create.mutateAsync(dinner()));
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
        act(() => db().refuseAll('permission-denied'));
        await settle();
        expect(now().status).toBe('failed');
        await settle(LISTEN_AGAIN_MS);
        expect(now().status).toBe('failed');
    });

    test('comes from the plain read when listening ends, and from the listener when it is back', async () => {
        const {now} = await openFloor();

        db().hold();
        const id = await act(() => now().create.mutateAsync(dinner()));

        act(() => db().refuseAll('unavailable'));
        db().refuseSaves(null);
        db().refuseReads(null);
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
        db().release();
        await settle(LISTEN_AGAIN_MS);
        db().colleague.save(`reservations/${id}`, {status: 'checked_in'});
        await settle();
        expect(now().status).toEqual({t1: 'occupied'});
    });

    test('that is still on its way when somebody else signs in never reaches the screen of that person', async () => {
        const {now, page} = await openFloor();
        let accept!: () => void;

        db().hold();
        db().whenAccepted(() => new Promise((resolve) => { accept = resolve; }));
        const saving = now().create.mutateAsync(dinner());

        await settle();
        expect(accept).toBeDefined();
        closeLiveQueries(context.queryClient);
        context.queryClient.clear();
        page.unmount();
        const next = show(() => useFloor(today(), today(), 'venue', 'org'));

        db().release();
        await settle();
        accept();
        await act(async () => { await saving; });
        // What this person may see comes from their own question, not from the save of the one before.
        expect(next.result.current.data).toHaveLength(1);
        expect(Date.parse(next.result.current.data![0]!.updatedAt)).toBeLessThan(Date.now() - 12 * HOUR);
    });

    test('is not told to the next person, who is saving something as well', async () => {
        const {now, page} = await openFloor();
        const {sdk} = db();
        const run = sdk.runTransaction;
        const go: (() => void)[] = [];

        // Both saves are on their way to the database for as long as the test wants.
        sdk.runTransaction = async (...request) => {
            await new Promise<void>((resolve) => { go.push(resolve); });

            return run(...request);
        };
        const first = now().create.mutateAsync(dinner());

        await settle();
        closeLiveQueries(context.queryClient);
        context.queryClient.clear();
        page.unmount();
        const next = await openFloor();
        const second = next.now().create.mutateAsync(dinner({tableId: 't2', guestId: 'bob'}));

        await settle();
        db().hold();
        go[0]!();
        await act(async () => { await first; });
        await settle();
        expect(next.now().status).toEqual({});
        go[1]!();
        await act(async () => { await second; });
        await settle();
        expect(next.now().status).toEqual({t2: 'reserved'});
    });

    test.each([0, REPORT_LATE_MS])('is forgotten when the person signs out %i ms after the save, and no longer looked at', async (after) => {
        const {now, page} = await openFloor();
        const {sdk} = db();
        let answerNow = () => {};

        db().hold();
        await act(() => now().create.mutateAsync(dinner()));
        const look = sdk.getDoc;

        // The late look at the booking is under way when they leave.
        sdk.getDoc = async (reference) => {
            const answer = await look(reference);

            await new Promise<void>((resolve) => { answerNow = resolve; });

            return answer;
        };
        await settle(after);
        page.unmount();
        closeLiveQueries(context.queryClient);
        context.queryClient.clear();
        db().takeReads();
        answerNow();
        await settle(REPORT_LATE_MS * 100);
        expect(db().takeReads()).toEqual([]);
        expect(context.queryClient.getQueryCache().getAll()).toEqual([]);
    });

    test('disappears when it may no longer be read, and comes back with the next report', async () => {
        const {now} = await openFloor();
        const {sdk} = db();
        const look = sdk.getDoc;

        db().hold();
        await act(() => now().create.mutateAsync(dinner()));
        sdk.getDoc = async () => { throw Object.assign(new Error('No'), {code: 'permission-denied'}); };
        await settle(REPORT_LATE_MS);
        sdk.getDoc = look;
        db().takeReads();
        expect(now().status).toEqual({});
        await settle(REPORT_LATE_MS * 3);
        expect(db().takeReads()).toEqual([]);
        db().release();
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
    });

    test('does not make a list look fresh that was loaded long before', async () => {
        const week = show(() => useFloor(today(), addLocalDays(today(), 7)));

        await settle();
        week.unmount();
        await settle(LISTEN_ON_MS * 2);
        const {now} = await openFloor();
        const old = context.queryClient.getQueryCache().getAll().find((query) => query.meta?.bookings && !query.isActive())!;

        db().hold();
        await act(() => now().create.mutateAsync(dinner()));
        await settle(REPORT_LATE_MS);
        // The late look at the booking has just changed this list too. Whoever opens it still has to ask for the rest.
        expect(old.state.data).toHaveLength(1);
        expect(old.state.isInvalidated).toBe(true);
    });

    test('counts as saved when its answer was lost and the second try was refused, as for somebody who may only create', async () => {
        const {now} = await openFloor();

        db().whenAccepted(() => { throw Object.assign(new Error('Refused'), {code: 'permission-denied'}); });
        const id = await act(() => now().create.mutateAsync(dinner({tableId: null, status: 'waiting'})));

        await settle();
        expect(now().floor.data).toEqual([expect.objectContaining({id, status: 'waiting'})]);
        expect(db().list('reservations')).toHaveLength(1);
    });

    test.each([
        ['deletes it', (id: string) => db().colleague.remove(`reservations/${id}`)],
        ['moves it to another day', (id: string) => db().colleague.save(`reservations/${id}`, {serviceDate: addLocalDays(today(), 3)})],
    ])('stays away when a colleague %s before this device has its answer', async (_what, change) => {
        const {now, seen} = await openFloor();
        let answerNow!: () => void;

        db().whenAccepted(() => new Promise((resolve) => { answerNow = resolve; }));
        const saving = now().create.mutateAsync(dinner());

        await settle();
        change(db().list('reservations')[0]!.id as string);
        await settle();
        expect(now().status).toEqual({});
        answerNow();
        await act(async () => { await saving; });
        db().takeReads();
        await settle(REPORT_LATE_MS);
        expect(seen).toEqual([{}, {t1: 'reserved'}, {}]);
        expect(db().takeReads()).toEqual([]);
    });

    test('is not undone by a first report that is older and took very long', async () => {
        db().hold();
        const {now, seen} = await openFloor();

        await act(() => now().create.mutateAsync(dinner()));
        await settle(Math.max(REPORT_LATE_MS, LISTENER_SILENT_MS));
        expect(now().status).toEqual({t1: 'reserved'});
        // From before the booking.
        act(() => db().deliver());
        await settle();
        expect(now().status).toEqual({t1: 'reserved'});
        db().release();
        await settle();
        expect(seen).toEqual([{t1: 'reserved'}]);
    });

    test('is in the list even if it is saved while that list is asked for a second time', async () => {
        const {sdk} = db();
        const ask = sdk.getDocsFromServer;
        const answers: (() => void)[] = [];

        db().hold();
        const {now} = await openFloor();

        sdk.getDocsFromServer = async (question) => {
            const answer = await ask(question);

            // A save asks for the bookings of its table, which is not the list.
            if (question.filters.some((filter) => 'field' in filter && filter.field === 'tableId')) return answer;

            await new Promise<void>((resolve) => { answers.push(resolve); });

            return answer;
        };
        await settle(LISTENER_SILENT_MS);
        await act(() => now().create.mutateAsync(dinner()));
        answers[0]!();
        await settle();
        await act(() => now().create.mutateAsync(dinner({tableId: 't2', guestId: 'bob'})));
        answers[1]!();
        await settle();
        expect(now().status).toEqual({t1: 'reserved', t2: 'reserved'});
        expect(answers).toHaveLength(2);
    });

    test('is as the last save left it when the answers come in the wrong order, also in a list without a listener', async () => {
        stored('ada');
        const week = show(() => useFloor(today(), addLocalDays(today(), 7)));

        await settle();
        week.unmount();
        await settle(LISTEN_ON_MS * 2);
        const {now} = await openFloor();
        const old = context.queryClient.getQueryCache().getAll().find((query) => query.meta?.bookings && !query.isActive())!;
        let answerFirst!: () => void;

        db().hold();
        db().whenAccepted(() => new Promise((resolve) => { answerFirst = resolve; }));
        const first = now().update.mutateAsync({reservationId: 'ada', data: {tableId: 't2'}});

        await settle();
        db().whenAccepted(null);
        await act(() => now().update.mutateAsync({reservationId: 'ada', data: {status: 'checked_in'}}));
        answerFirst();
        await act(async () => { await first; });

        // At once, and after the late look at the booking.
        for (const time of [0, REPORT_LATE_MS]) {
            await settle(time);
            expect(now().status).toEqual({t2: 'occupied'});
            expect(old.state.data).toEqual([expect.objectContaining({tableId: 't2', status: 'checked_in'})]);
        }
    });

    test('leaves its table at once when its event is deleted by somebody who has to delete the bookings one by one', async () => {
        const {sdk} = db();
        const batch = sdk.writeBatch;

        // Only the owner may delete bookings without the lock of their table.
        sdk.writeBatch = () => {
            const real = batch();
            let isRefused = false;

            return {
                ...real,
                delete: (reference) => {
                    isRefused ||= reference.path.startsWith('reservations/');
                    real.delete(reference);
                },
                commit: async () => {
                    if (isRefused) throw Object.assign(new Error('No'), {code: 'permission-denied'});

                    await real.commit();
                },
            };
        };
        const page = show(() => ({bookings: useReservationsByEvent('jazz', 'org'), ...useSaves(), removeEvent: useDeleteEvent()}));

        await settle();

        for (const tableId of ['t1', 't2']) await act(() => page.result.current.createForEvent.mutateAsync(party({tableId, guestId: tableId})));
        await settle();
        expect(statusOf(page.result.current.bookings.data as ScheduleReservation[])).toEqual({t1: 'reserved', t2: 'reserved'});
        db().hold();
        await act(() => page.result.current.removeEvent.mutateAsync('jazz'));
        await settle();
        expect(statusOf(page.result.current.bookings.data as ScheduleReservation[])).toEqual({});
        expect(db().list('reservations')).toEqual([]);
    });
});
