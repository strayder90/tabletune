/** How a booking asks for what it depends on. What it then decides is in `reservation-transactions.emulator.test.ts`. */
import {beforeEach, expect, test, vi} from 'vitest';

import {writeReservationAtomically} from '@/services/reservation-transactions';
import type {CreateServiceReservationInput} from '@/types/firestore';

const mocks = vi.hoisted(() => ({get: vi.fn(), set: vi.fn()}));

vi.mock('firebase/firestore', async (importOriginal) => ({
    ...await importOriginal<typeof import('firebase/firestore')>(),
    collection: (_db: unknown, name: string) => name,
    doc: (...path: string[]) => path.length === 1 ? {id: 'new', path: `${path[0]}/new`} : {id: path.at(-1), path: path.slice(1).join('/')},
    runTransaction: (_db: unknown, run: (transaction: unknown) => unknown) => run({get: mocks.get, set: mocks.set}),
    serverTimestamp: () => 'now',
}));

const stored: Record<string, Record<string, unknown> | undefined> = {};
const answer = ({id, path}: {id: string; path: string}) => ({id, exists: () => stored[path] !== undefined, data: () => stored[path]});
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
