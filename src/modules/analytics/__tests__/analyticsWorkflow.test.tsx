/** Reports over saved bookings. Everything but the database is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {noonToday} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {savedBookings} from '@/testing/savedBookings';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
const saved = () => savedBookings(db());
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

const page = () => document.body.textContent ?? '';
const total = () => Number(page().match(/Total Reservations(\d+)Across/)?.[1]);

async function choose(field: RegExp, option: string | RegExp) {
    fireEvent.mouseDown(screen.getAllByRole('combobox', {name: field})[0]!);
    await act(async () => { fireEvent.click(screen.getByRole('option', {name: option})); });
    await app.settle();
}

beforeEach(() => {
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    world.db = createFakeFirestore();
    seedOrganization(db());
    saved().gala();
});

afterEach(() => vi.useRealTimers());

describe('the report of a venue', () => {
    test('counts the bookings for events, by the person who made them, and leaves the restaurant out', async () => {
        savePerson(db(), 'mia', 'hostess', {permissions: {reservations: 15}});
        saved().party('Bo');
        saved().party('Di', {reservedBy: 'mia', createdBy: 'mia', tableId: null, status: 'waiting'});
        saved().party('Ed', {reservedBy: 'mia', createdBy: 'mia', tableId: null, status: 'waiting'});
        saved().dinner('Ada');
        app = await openApp('/analytics');

        expect(total()).toBe(3);
        expect(page()).toMatch(/Top CreatorMia Member2 reservations66\.7%/);
    });

    test('never counts bookings of another venue or another organization', async () => {
        saved().party('Bo');
        saved().party('Di', {venueId: 'club'});
        saved().party('Ed', {organizationId: 'rival'});
        app = await openApp('/analytics');
        expect(total()).toBe(1);

        await choose(/Venue/, 'Night Club');
        await waitFor(() => expect(total()).toBe(1));
        expect(page()).toMatch(/Di Kos/);
        expect(page()).not.toMatch(/Bo Kos/);
    });

    test('can be narrowed to one event, and to a period without bookings', async () => {
        saved().gala();
        db().colleague.save('events/soiree', {...db().read('events/gala'), name: 'Soiree'});
        saved().party('Bo');
        saved().party('Di', {eventId: 'soiree'});
        app = await openApp('/analytics');
        expect(total()).toBe(2);
        await choose(/Event/, /Soiree/);
        await waitFor(() => expect(total()).toBe(1));

        await choose(/Date range/, /Last week/i);
        await waitFor(() => expect(page()).not.toMatch(/Di Kos/));
    });

    test('that cannot be read says so instead of showing zero', async () => {
        saved().party('Bo');
        app = await openApp('/dashboard');
        db().refuseReads('unavailable');
        await app.go('/analytics');

        expect(total()).toBeNaN();
        db().refuseReads(null);
        await act(async () => { fireEvent.click(screen.getAllByRole('button', {name: /Retry|Try again/i})[0]!); });
        await app.settle();
        expect(total()).toBe(1);
    });
});

test('somebody who may see reports of one venue is offered no other', async () => {
    savePerson(db(), 'mia', 'manager', {capabilities: {'analytics.view': true}, permissions: {reservations: 1, events: 1, staff: 1}});
    db().colleague.save('users/mia', {venueIds: ['bar']});
    app = await openApp('/analytics', {as: 'mia'});
    fireEvent.mouseDown(screen.getAllByRole('combobox', {name: /Venue/})[0]!);

    expect(within(screen.getByRole('listbox')).queryByText('Night Club')).not.toBeInTheDocument();
});
