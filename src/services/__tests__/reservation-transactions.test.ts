/** How a booking asks for what it depends on. What it then decides is in `reservation-transactions.emulator.test.ts`. */
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {UNCONFIRMED_CODE} from '@/services/errors';
import {findUnconfirmedReservation, UnconfirmedReservationError, writeReservationAtomically} from '@/services/reservation-transactions';
import type {CreateServiceReservationInput} from '@/types/firestore';

const mocks = vi.hoisted(() => ({get: vi.fn(), set: vi.fn(), look: vi.fn(), afterwards: vi.fn()}));

vi.mock('firebase/firestore', async (importOriginal) => ({
    ...await importOriginal<typeof import('firebase/firestore')>(),
    collection: (_db: unknown, name: string) => name,
    doc: (...path: string[]) => path.length === 1 ? {id: 'new', path: `${path[0]}/new`} : {id: path.at(-1), path: path.slice(1).join('/')},
    runTransaction: async (_db: unknown, run: (transaction: unknown) => unknown) => {
        const result = await run({get: mocks.get, set: mocks.set, update: mocks.set, delete: mocks.set});

        // The database has the change by now, and its answer is on the way.
        await mocks.afterwards();

        return result;
    },
    getDoc: mocks.look,
    serverTimestamp: () => 'now',
}));

const stored: Record<string, Record<string, unknown> | undefined> = {};
const answer = ({id, path}: {id: string; path: string}) => ({id, exists: () => stored[path] !== undefined, data: () => stored[path]});
const lost = () => Object.assign(new Error('offline'), {code: 'unavailable'});
const dinner: CreateServiceReservationInput = {
    organizationId: 'org', venueId: 'venue', tableId: 't1', guestId: 'ada', guestsCount: 2, serviceDate: '2030-06-10',
    startsAt: '2030-06-10T18:00:00Z', endsAt: '2030-06-10T20:00:00Z', createdBy: 'maria', reservedBy: 'maria',
} as CreateServiceReservationInput;

beforeEach(() => {
    vi.resetAllMocks();
    stored['venues/venue'] = {organizationId: 'org', timeZone: 'UTC'};
    stored['tables/t1'] = {venueId: 'venue', capacity: 4};
    stored['reservationTableLocks/t1'] = {organizationId: 'org', venueId: 'venue', revision: 3, lastReservationId: 'old', entries: {}};
});

test('asks for the venue, the table and its lock together, and writes only after all of them have answered', async () => {
    const waiting: (() => void)[] = [];

    mocks.get.mockImplementation((ref: {id: string; path: string}) => new Promise((resolve) => { waiting.push(() => resolve(answer(ref))); }));
    const saving = writeReservationAtomically({create: dinner});

    await vi.waitFor(() => expect(mocks.get.mock.calls.map(([{path}]) => path)).toEqual(['venues/venue', 'tables/t1', 'reservationTableLocks/t1']));
    waiting[0]!();
    waiting[1]!();
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    expect(mocks.set).not.toHaveBeenCalled();

    waiting[2]!();
    await expect(saving).resolves.toBe('new');
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({path: 'reservationTableLocks/t1'}), expect.objectContaining({revision: 4}));
});

test('names the first problem, also when a later question is refused as well', async () => {
    stored['venues/venue'] = {organizationId: 'other'};
    mocks.get.mockImplementation(async (ref: {id: string; path: string}) => {
        if (ref.path.startsWith('reservationTableLocks')) throw Object.assign(new Error('refused'), {code: 'permission-denied'});

        return answer(ref);
    });

    await expect(writeReservationAtomically({create: dinner})).rejects.toThrow('Venue does not belong to this organization');
    expect(mocks.set).not.toHaveBeenCalled();
});

describe('an answer that got lost after the booking was sent', () => {
    beforeEach(() => {
        mocks.get.mockImplementation(async (ref: {id: string; path: string}) => answer(ref));
        mocks.afterwards.mockRejectedValue(lost());
    });

    test('is looked up, and a booking that is there counts as saved', async () => {
        mocks.look.mockResolvedValue({exists: () => true, data: () => dinner});
        await expect(writeReservationAtomically({create: dinner})).resolves.toBe('new');
    });

    test('leaves it open when the database cannot be asked either, and remembers which booking it was', async () => {
        mocks.look.mockRejectedValue(lost());
        const failure = await writeReservationAtomically({create: dinner}).catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(UnconfirmedReservationError);
        expect(failure).toMatchObject({code: UNCONFIRMED_CODE, reservationId: 'new'});

        mocks.look.mockResolvedValue({exists: () => true, data: () => dinner});
        await expect(findUnconfirmedReservation('new')).resolves.toBe(true);
        expect(mocks.look).toHaveBeenLastCalledWith(expect.objectContaining({path: 'reservations/new'}));
    });

    test('is a failure too when the database does not let this person see it, because then it is not theirs', async () => {
        mocks.look.mockRejectedValue(Object.assign(new Error('refused'), {code: 'permission-denied'}));
        await expect(writeReservationAtomically({create: dinner})).rejects.toMatchObject({code: 'unavailable'});
    });

    test('is a failure once the database says that the booking is not there', async () => {
        mocks.look.mockResolvedValue({exists: () => false});
        await expect(writeReservationAtomically({create: dinner})).rejects.toMatchObject({code: 'unavailable'});
        await expect(findUnconfirmedReservation('new')).resolves.toBe(false);
    });
});

describe('a second attempt, because somebody else changed the table meanwhile', () => {
    const change = {id: 't1', data: () => ({revision: 9})};

    // The first attempt was sent and refused. The lock moved on, so the app tries again, and then the line is gone.
    beforeEach(() => {
        mocks.get.mockImplementationOnce(async (ref) => answer(ref)).mockImplementationOnce(async (ref) => answer(ref)).mockImplementationOnce(async (ref) => answer(ref))
            .mockRejectedValue(lost());
        mocks.afterwards.mockRejectedValue(Object.assign(new Error('refused'), {code: 'permission-denied'}));
    });

    test('still finds the booking of the first one', async () => {
        mocks.look.mockImplementation(async ({path}: {path: string}) => path.startsWith('reservationTableLocks') ? change : {exists: () => true, data: () => dinner});
        await expect(writeReservationAtomically({create: dinner})).resolves.toBe('new');
        expect(mocks.set).toHaveBeenCalled();
    });

    test('leaves it open when nobody can say whether the first one is there', async () => {
        mocks.look.mockImplementation(async ({path}: {path: string}) => { if (path.startsWith('reservationTableLocks')) return change; throw lost(); });
        await expect(writeReservationAtomically({create: dinner})).rejects.toBeInstanceOf(UnconfirmedReservationError);
    });
});

test('a changed booking without an answer is open too', async () => {
    stored['reservations/old'] = {...dinner, bookingType: 'service', status: 'confirmed', tableId: null};
    mocks.get.mockImplementation(async (ref: {id: string; path: string}) => answer(ref));
    mocks.afterwards.mockRejectedValue(lost());
    await expect(writeReservationAtomically({id: 'old', changes: {notes: 'Window'}})).rejects.toMatchObject({code: UNCONFIRMED_CODE});
    expect(mocks.look).not.toHaveBeenCalled();
});

test('a line that was gone before anything was sent leaves nothing open', async () => {
    mocks.get.mockRejectedValue(lost());
    await expect(writeReservationAtomically({create: dinner})).rejects.toMatchObject({code: 'unavailable'});
    expect(mocks.look).not.toHaveBeenCalled();
});
