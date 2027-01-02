/**
 * Every address of the app, opened by hand, for the owner, for somebody whose role allows nothing, for one right at a time and for a
 * guest. The rights come from the roles in the database, as they do for real.
 */
import {act, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {eventTimes, noonToday} from '@/testing/eventTimes';
import {createFakeFirestore, type FakeFirestore} from '@/testing/fakeFirestore';
import {openApp, savePerson, seedOrganization, type OpenApp} from '@/testing/openApp';

const world = vi.hoisted(() => ({db: undefined as unknown}));
const db = () => world.db as FakeFirestore;
let app: OpenApp;

vi.mock('firebase/firestore', async (original) => (await import('@/testing/firestoreStandIn')).standIn(original, world));
// A canvas needs a real browser.
vi.mock('@modules/floorEditor/components/FloorCanvas', () => ({default: () => <div>Floor of the venue</div>}));
vi.mock('@modules/floorEditor/components/EditorCanvas', () => ({default: () => <div>Floor of the venue</div>}));

const [READ, CREATE, UPDATE] = [1, 2, 4];
const today = () => new Date().toISOString().slice(0, 10);

/** An address, what the page there shows, and the smallest right that opens it. */
const PAGES: [path: string, shows: RegExp, right: {permissions?: Record<string, number>; capabilities?: Record<string, boolean>}][] = [
    ['/dashboard', /Live Operations Feed/, {capabilities: {'dashboard.view': true}}],
    ['/analytics', /Analytics/, {capabilities: {'analytics.view': true}}],
    ['/venues', /Night Club/, {permissions: {venues: READ}}],
    ['/venues/add', /Add Venue|New Venue|Create/, {permissions: {venues: READ | CREATE}}],
    ['/venues/bar/edit', /Edit Venue/, {permissions: {venues: READ | UPDATE}}],
    ['/floor-maps', /Floor Maps/, {permissions: {floors: READ}}],
    ['/floor-maps/add', /New Floor Map/, {permissions: {floors: READ | CREATE}}],
    ['/floor-maps/hall/edit', /Edit Floor Map/, {permissions: {floors: READ | UPDATE}}],
    // A plan is drawn on a large screen only. A phone says so.
    ['/floor-maps/floors/hall/edit', /Floor of the venue|Floor Plan Editor Unavailable/, {permissions: {floors: READ | UPDATE, tables: READ}}],
    ['/operations/events', /Events/, {permissions: {events: READ}}],
    ['/operations/events/add', /Create New Event/, {permissions: {events: READ | CREATE}}],
    ['/operations/events/gala/edit', /Edit Event/, {permissions: {events: READ | UPDATE}}],
    ['/operations/events/gala/floors/hall', /Floor of the venue/, {permissions: {events: READ, reservations: READ, tables: READ, floors: READ}}],
    ['/operations/tables', /Tables/, {permissions: {tables: READ}}],
    ['/operations/tables/events/gala/manage', /Gala/, {permissions: {tables: READ, events: READ, reservations: READ, floors: READ}}],
    ['/operations/schedule', /Schedule/, {permissions: {schedule: READ}}],
    ['/operations/reservations', /Reservations/, {permissions: {reservations: READ}}],
    ['/operations/reservations/floor/hall', /Floor of the venue/, {permissions: {reservations: READ, tables: READ, floors: READ}}],
    ['/operations/reservations/assign/waiting', /Select a free table/, {permissions: {reservations: READ | UPDATE, schedule: READ | CREATE, tables: READ, floors: READ}}],
    ['/admin/staff', /Manage users/, {permissions: {staff: READ}}],
    ['/admin/staff/add', /New User|Add User|Create/, {permissions: {staff: READ | CREATE}}],
];

/** Addresses outside of the daily work. */
const ALONE: [path: string, as: string | null, shows: RegExp][] = [
    ['/welcome', null, /Welcome to Table Tune/],
    ['/auth/action', null, /This link is invalid/],
    ['/?forgot=1', null, /Send reset link/],
    ['/nowhere', 'olga', /Night Club/],
    ['/nowhere', null, /Log In|Sign In/i],
];

/** Addresses of the admin of TableTune, and of owners only. */
const RESTRICTED = ['/administration/overview', '/administration/requests', '/administration/customers', '/administration/support', '/admin/roles', '/admin/roles/add'];
const OWN_ACCOUNT: [string, RegExp][] = [
    ['/admin/settings', /Settings/], ['/admin/settings/account', /Account/], ['/admin/settings/security', /Security|Password/], ['/admin/settings/general', /General/],
    ['/support', /Support/],
];

/** The screen of a phone: every question about a width up to a limit is answered with yes. */
function usePhone() {
    const {matchMedia} = window;

    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({...matchMedia(query), matches: query.includes('max-width')}));
}

const shown = () => document.body.textContent ?? '';

beforeEach(() => {
    // At 08:00 the restaurant reopens and takes priority over an event that started an hour earlier.
    // Keep the dashboard fixture in the middle of today's service with a live event.
    vi.setSystemTime(noonToday());
    world.db = createFakeFirestore();
    seedOrganization(db());
    db().colleague.save('events/gala', {
        organizationId: 'org', venueId: 'bar', name: 'Gala', status: 'confirmed', description: '', entryPrice: 0, floorMapSnapshotId: 'hall', ...eventTimes(),
    });
    db().colleague.save('guestProfiles/ada', {organizationId: 'org', firstName: 'Ada', lastName: 'Kos', phoneNumber: null, tags: []});
    db().colleague.save('reservations/waiting', {
        organizationId: 'org', venueId: 'bar', bookingType: 'service', eventId: null, guestId: 'ada', guestName: {firstName: 'Ada', lastName: 'Kos'}, guestsCount: 2,
        serviceDate: today(), startsAt: new Date().toISOString(), endsAt: null, status: 'waiting', tableId: null,
    });
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
});

describe.each(PAGES)('%s', (path, text, right) => {
    test('opens for the owner, on a large screen in the light theme', async () => {
        localStorage.setItem('tabletune.theme', 'light');
        app = await openApp(path);

        await waitFor(() => expect(shown()).toMatch(text));
        expect(shown()).not.toMatch(/No access/i);
        expect(app.location().pathname).toBe(path);
    });

    test('opens for the owner, on a phone in the light theme', async () => {
        localStorage.setItem('tabletune.theme', 'light');
        usePhone();
        app = await openApp(path);

        await waitFor(() => expect(shown()).toMatch(text));
        expect(app.location().pathname).toBe(path);
    });

    test('opens with just the right it needs, on a phone in the dark theme', async () => {
        savePerson(db(), 'mia', 'manager', right);
        usePhone();
        app = await openApp(path, {as: 'mia'});

        await waitFor(() => expect(shown()).toMatch(text));
        expect(shown()).not.toMatch(/No access/i);
    });

    test('stays closed without a right, and nothing of the page is shown or asked for', async () => {
        savePerson(db(), 'mia', 'staff');
        app = await openApp(path, {as: 'mia'});

        expect(await screen.findByText(/No access/i)).toBeInTheDocument();
        expect(db().takeReads().filter((read) => /^(reservations|guestProfiles|events|floorMaps|tables)/.test(read))).toEqual([]);
    });

    test('leads a guest to the login, without a question to the database', async () => {
        app = await openApp(path, {as: null});

        await waitFor(() => expect(app.location().pathname).toBe('/'));
        expect(app.location().state).toMatchObject({from: {pathname: path}});
        expect(db().takeReads()).toEqual([]);
    });
});

describe.each(RESTRICTED)('%s', (path) => {
    test('is closed for staff, whatever their role allows', async () => {
        savePerson(db(), 'mia', 'staff', {permissions: {reservations: 15, staff: 15, events: 15}, capabilities: {'roles.manage': true}});
        app = await openApp(path, {as: 'mia'});

        await waitFor(() => expect(app.location().pathname !== path || /No access/i.test(shown())).toBe(true));
        expect(shown()).not.toMatch(/Customers|Permission Matrix/);
    });
});

test.each(ALONE)('%s as %s leads to a page that helps', async (path, as, text) => {
    app = await openApp(path, {as});

    await waitFor(() => expect(shown()).toMatch(text));
});

test('every page of a paused organization makes way for the reason', async () => {
    db().colleague.save('organizations/org', {pausedAt: new Date().toISOString()});
    app = await openApp('/operations/reservations');

    await waitFor(() => expect(shown()).toMatch(/paused/i));
    expect(screen.queryByRole('button', {name: 'Add Reservation'})).not.toBeInTheDocument();
});

test.each(OWN_ACCOUNT)('%s is open to everybody in the team', async (path, text) => {
    savePerson(db(), 'mia', 'staff');
    app = await openApp(path, {as: 'mia'});

    await waitFor(() => expect(shown()).toMatch(text));
    expect(shown()).not.toMatch(/No access/i);
});

test('a right that is taken away closes the page while it is open, as soon as the role is read again', async () => {
    savePerson(db(), 'mia', 'manager', {permissions: {events: READ}});
    app = await openApp('/operations/events', {as: 'mia'});
    expect(await screen.findByText('Gala')).toBeInTheDocument();

    db().colleague.save('roles/of-mia', {permissions: {}});
    await act(() => app.client.invalidateQueries({queryKey: ['roles']}));
    expect(await screen.findByText(/No access/i)).toBeInTheDocument();
    expect(screen.queryByText('Gala')).not.toBeInTheDocument();
});

test('the addresses of an event that is still a draft stay closed for somebody who may only look', async () => {
    db().colleague.save('events/gala', {status: 'draft'});
    savePerson(db(), 'mia', 'staff', {permissions: {events: READ, reservations: READ, tables: READ, floors: READ}});
    app = await openApp('/operations/events/gala/floors/hall', {as: 'mia'});

    await waitFor(() => expect(shown()).not.toBe(''));
    expect(shown()).not.toMatch(/Floor of the venue/);
});
