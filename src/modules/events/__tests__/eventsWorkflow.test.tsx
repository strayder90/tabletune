/** Events from the first click to the database. Everything but the database is real. */
import {act, fireEvent, screen, waitFor, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {eventTimes, noonToday} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';
import {addLocalDays} from '@/utils/venue-time';
import {setEventTab} from '@redux/events/EventsSlice';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
const day = (days: number) => addLocalDays(new Date().toISOString().slice(0, 10), days);
const READ_EVENTS = {permissions: {events: 1, reservations: 1, floors: 1, tables: 1}};
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));

function saveEvent(id: string, changes: Record<string, unknown> = {}) {
    db().colleague.save(`events/${id}`, {
        organizationId: 'org', venueId: 'bar', name: id, description: '', status: 'confirmed', entryPrice: 5, category: null, coverImageUrl: null,
        ...eventTimes(), floorMapSnapshotId: 'hall', ...changes,
    });
}

const dialog = async (name?: RegExp) => within(await screen.findByRole('dialog', name && {name}));
const field = (name: RegExp) => screen.getByRole('textbox', {name});
const press = (name: string | RegExp) => act(async () => { fireEvent.click(screen.getByRole('button', {name})); });
const timeOf = (label: string) => screen.getAllByLabelText<HTMLInputElement>(new RegExp(`^${label}`)).find((element) => element.tagName === 'INPUT')!;
const isClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

const showTab = async (name: string) => fireEvent.click(await screen.findByRole('tab', {name: new RegExp(name)}));

async function chooseFromMenu(event: string, item: RegExp) {
    await screen.findByText(event);
    fireEvent.click(screen.getByRole('button', {name: 'Event options'}));
    await act(async () => { fireEvent.click(screen.getByRole('menuitem', {name: item})); });
}

beforeEach(() => {
    // An event of this evening has to be still to come, whenever the tests run.
    vi.useFakeTimers({toFake: ['Date'], now: noonToday()});
    world.db = createFakeFirestore();
    seedOrganization(db());
});

afterEach(() => { vi.useRealTimers(); });

test('a new event is saved for this venue with its floor, and shows in the list without a reload', async () => {
    app = await openApp('/operations/events');
    await app.go('/operations/events/add');
    await dialog();
    fireEvent.change(field(/Event Name/), {target: {value: 'Jazz night'}});
    fireEvent.change(timeOf('Starts'), {target: {value: '19:00'}});
    await press('Create');
    await isClosed();

    expect(app.location().pathname).toBe('/operations/events');
    await showTab('Upcoming');
    expect(await screen.findByText('Jazz night')).toBeInTheDocument();
    expect(db().list('events')).toMatchObject([{name: 'Jazz night', organizationId: 'org', venueId: 'bar', floorMapSnapshotId: 'hall', status: 'draft'}]);
});

test('an event without a name cannot be saved', async () => {
    app = await openApp('/operations/events/add');
    await dialog();
    fireEvent.change(timeOf('Starts'), {target: {value: '19:00'}});

    expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
    fireEvent.change(field(/Event Name/), {target: {value: 'Jazz night'}});
    await waitFor(() => expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled());
});

test('the database refuses an event: the form keeps what was typed and says why', async () => {
    app = await openApp('/operations/events/add');
    await dialog();
    fireEvent.change(field(/Event Name/), {target: {value: 'Jazz night'}});
    fireEvent.change(timeOf('Starts'), {target: {value: '19:00'}});
    db().refuseSaves('permission-denied');
    await press('Create');

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(field(/Event Name/)).toHaveValue('Jazz night');
    expect(db().list('events')).toEqual([]);
});

test('an edited event keeps what was not touched', async () => {
    saveEvent('Gala', {description: 'Black tie', category: 'Live Music', startDate: `${day(3)}T18:00:00`, endDate: `${day(3)}T22:00:00`});
    app = await openApp('/operations/events/Gala/edit');
    await dialog();
    await waitFor(() => expect(field(/Event Name/)).toHaveValue('Gala'));
    fireEvent.change(field(/Event Name/), {target: {value: 'Summer gala'}});
    await press(/^(Update|Save)/);
    await isClosed();

    expect(db().read('events/Gala')).toMatchObject({
        name: 'Summer gala', description: 'Black tie', category: 'Live Music', startDate: `${day(3)}T18:00:00`, status: 'confirmed', floorMapSnapshotId: 'hall',
    });
});

describe('the list', () => {
    beforeEach(() => {
        saveEvent('Gala');
        saveEvent('Workshop', {status: 'draft'});
        saveEvent('Elsewhere', {venueId: 'club'});
        saveEvent('Theirs', {organizationId: 'rival'});
    });

    test('has the events of this venue only, and the drafts for those who plan them', async () => {
        app = await openApp('/operations/events');

        expect(await screen.findByText('Gala')).toBeInTheDocument();
        expect(screen.queryByText('Elsewhere')).not.toBeInTheDocument();
        expect(screen.queryByText('Theirs')).not.toBeInTheDocument();
        await showTab('Upcoming');
        expect(await screen.findByText('Workshop')).toBeInTheDocument();
    });

    test('hides drafts and every way to change an event from somebody who may only look', async () => {
        savePerson(db(), 'mia', 'staff', READ_EVENTS);
        app = await openApp('/operations/events', {as: 'mia'});

        expect(await screen.findByText('Gala')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Event options'})).not.toBeInTheDocument();
        await showTab('Upcoming');
        expect(screen.queryByText('Workshop')).not.toBeInTheDocument();
    });

    test('says that there is no access when the address of the form is opened by hand without the right', async () => {
        savePerson(db(), 'mia', 'staff', READ_EVENTS);
        app = await openApp('/operations/events/add', {as: 'mia'});

        expect(await screen.findByText(/No access/i)).toBeInTheDocument();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    test('a deleted event takes its bookings along, and only its own', async () => {
        const booking = {organizationId: 'org', venueId: 'bar', guestId: 'ada', guestsCount: 2, status: 'pending', tableId: null};

        db().colleague.save('reservations/of-gala', {...booking, eventId: 'Gala'});
        db().colleague.save('reservations/of-workshop', {...booking, eventId: 'Workshop'});
        app = await openApp('/operations/events');
        await chooseFromMenu('Gala', /Delete/);
        const confirm = (await dialog()).getByRole('button', {name: /^Delete/});

        await act(async () => { fireEvent.click(confirm); });
        await isClosed();

        await waitFor(() => expect(screen.queryByText('Gala')).not.toBeInTheDocument());
        expect(db().list('reservations').map(({id}) => id)).toEqual(['of-workshop']);
        expect(db().read('events/Workshop')).toBeDefined();
    });

    test('a category is changed on the card, and taken away again', async () => {
        app = await openApp('/operations/events');
        const choose = async (category: string | RegExp) => {
            const buttons = await screen.findAllByRole('button', {name: /Change category/});

            fireEvent.click(buttons[0]!);
            await act(async () => { fireEvent.click(screen.getByRole('menuitem', {name: category})); });
        };
        const categories = () => db().list('events').map(({category}) => category).filter(Boolean);

        await choose('Live Music');
        expect(await screen.findByText('Category updated')).toBeInTheDocument();
        expect(categories()).toEqual(['Live Music']);
        await choose(/No category/);
        await waitFor(() => expect(categories()).toEqual([]));
    });

    test('a refused category says so, and the message can be closed', async () => {
        app = await openApp('/operations/events');
        fireEvent.click((await screen.findAllByRole('button', {name: /Change category/}))[0]!);
        db().refuseSaves('permission-denied');
        await act(async () => { fireEvent.click(screen.getByRole('menuitem', {name: 'Live Music'})); });
        const problem = await screen.findByRole('alert');

        fireEvent.click(within(problem).getByRole('button', {name: /close|dismiss/i}));
        await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
        expect(db().list('events').every(({category}) => !category)).toBe(true);
    });

    test('a change by a colleague shows at once', async () => {
        app = await openApp('/operations/events');
        await screen.findByText('Gala');
        act(() => saveEvent('Gala', {name: 'Winter gala'}));

        expect(await screen.findByText('Winter gala')).toBeInTheDocument();
    });
});

test('an event without a floor says that it has none instead of opening an empty one', async () => {
    saveEvent('Gala', {floorMapSnapshotId: null});
    app = await openApp('/operations/events');
    fireEvent.click(await screen.findByText('Gala'));
    const note = await dialog();

    fireEvent.click(note.getAllByRole('button').at(-1)!);
    await isClosed();
    expect(app.location().pathname).toBe('/operations/events');
});

test('a list that cannot be read offers another try, and the try brings the events', async () => {
    saveEvent('Gala');
    db().refuseReads('unavailable');
    app = await openApp('/operations/events');
    const retry = await screen.findByRole('button', {name: /Retry|Try again/});

    db().refuseReads(null);
    await act(async () => { fireEvent.click(retry); });
    expect(await screen.findByText('Gala')).toBeInTheDocument();
});

test('who sees no past events is not left on their tab', async () => {
    saveEvent('Gala');
    savePerson(db(), 'mia', 'hostess', READ_EVENTS);
    app = await openApp('/operations/events', {as: 'mia'});
    act(() => { app.store.dispatch(setEventTab('past')); });

    await waitFor(() => expect(app.store.getState().events.activeTab).toBe('active'));
    expect(screen.queryByRole('tab', {name: /Past/})).not.toBeInTheDocument();
});
