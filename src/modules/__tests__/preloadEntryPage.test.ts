import {beforeEach, describe, expect, test, vi} from 'vitest';

import {preloadEntryPage, preloadOtherPages} from '@modules/routes';

const loaded = vi.hoisted(() => [] as string[]);

/** Stands in for every page that may be fetched early, and notes when that happens. */
vi.mock('@utils/preloadable', () => ({
    preloadable: (load: () => Promise<unknown>) => ({
        preload: async () => {
            const name = /\/(\w+)(?:\.tsx)?["'`]/.exec(load.toString())?.[1] ?? 'unknown';

            if (name === failing.page) throw new Error('No connection');

            loaded.push(name);
        },
    }),
}));

vi.mock('@utils/idle', () => ({whenIdle: () => Promise.resolve()}));

const failing = vi.hoisted(() => ({page: ''}));

function storeLogin(isAuthenticated: boolean) {
    localStorage.setItem('persist:authentication', JSON.stringify({isAuthenticated: JSON.stringify(isAuthenticated)}));
}

describe('the code that is fetched before the first page opens', () => {
    beforeEach(() => {
        loaded.length = 0;
        failing.page = '';
        localStorage.clear();
    });

    test('somebody who is signed in and opens the app from the home screen gets the dashboard, not the login form', async () => {
        storeLogin(true);
        await preloadEntryPage('/');

        expect(loaded).toEqual(['Dashboard']);
    });

    test('a guest gets the login form first, and the dashboard while they type', async () => {
        storeLogin(false);
        await preloadEntryPage('/');

        expect(loaded).toEqual(['LoginForm', 'Dashboard']);
    });

    test('somebody who never used the app on this phone gets the login form', async () => {
        await preloadEntryPage('/');

        expect(loaded[0]).toBe('LoginForm');
    });

    test('a damaged note of the last visit counts as a guest', async () => {
        localStorage.setItem('persist:authentication', '{');
        await preloadEntryPage('/');

        expect(loaded[0]).toBe('LoginForm');
    });

    test.each([
        ['/dashboard', ['Dashboard']],
        ['/venues', ['VenuesPage']],
        ['/operations/reservations/floor/floor-1/tables/table-1/details', ['RestaurantFloorPage']],
        ['/floor-maps/floors/floor-1/edit', ['VenueFloorEditorPage']],
        ['/administration/requests', ['AdministrationPage']],
        // Leads on to another address.
        ['/administration', []],
    ])('somebody who is signed in and opens %s gets %j', async (path, expected) => {
        storeLogin(true);
        await preloadEntryPage(path);

        expect(loaded).toEqual(expected);
    });

    test('a guest gets the login form at every address, and not the page behind it', async () => {
        await preloadEntryPage('/analytics');

        expect(loaded).toEqual(['LoginForm', 'Dashboard']);
    });

    test('an invitation opens without the login form', async () => {
        await preloadEntryPage('/welcome');

        expect(loaded).toEqual(['WelcomePage']);
    });

    test.each([true, false])('email links load only the action page (signed in %s)', async signedIn => {
        storeLogin(signedIn);
        await preloadEntryPage('/auth/action');

        expect(loaded).toEqual(['AuthActionPage']);
    });

    test('a lost connection does not stop the start of the app', async () => {
        storeLogin(true);
        failing.page = 'Dashboard';

        await expect(preloadEntryPage('/dashboard')).resolves.toBeUndefined();
    });
});

describe('the code that is fetched while somebody looks at the first page', () => {
    beforeEach(() => {
        loaded.length = 0;
        failing.page = '';
    });

    test('the menu and the pages of the bottom bar come first, and every page only once', async () => {
        await preloadOtherPages();

        expect(loaded.slice(0, 4).toSorted()).toEqual(['Dashboard', 'EventsPage', 'NavigationDrawer', 'ReservationsPage']);
        expect(loaded).toContain('FloorMapsPage');
        expect(loaded.at(-1)).toBe('AnalyticsPage');
        expect(new Set(loaded).size).toBe(loaded.length);
    });

    test.each([{saveData: true}, {effectiveType: '3g'}])('avoids background downloads with %j', async connection => {
        vi.stubGlobal('navigator', {connection});
        try {
            await preloadOtherPages();
            expect(loaded).toEqual([]);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    test('logout stops outstanding speculative loads', async () => {
        const controller = new AbortController();
        const loading = preloadOtherPages(controller.signal);

        controller.abort();
        await loading;
        expect(loaded).toEqual([]);
    });

    test('a lost connection ends it quietly', async () => {
        failing.page = 'EventsPage';
        await expect(preloadOtherPages()).resolves.toBeUndefined();

        expect(loaded).toContain('ReservationsPage');
        expect(loaded).not.toContain('AnalyticsPage');
    });
});
