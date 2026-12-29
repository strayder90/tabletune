import {beforeEach, describe, expect, test, vi} from 'vitest';

import {preloadEntryPage} from '@modules/routes';

const loaded = vi.hoisted(() => [] as string[]);

/** Stands in for every page that may be fetched early, and notes when that happens. */
vi.mock('@utils/preloadable', () => ({
    preloadable: (load: () => Promise<unknown>) => ({
        preload: async () => {
            const name = /(LoginForm|Dashboard|VenuesPage)\b/.exec(load.toString())?.[1] ?? 'unknown';

            if (name === failing.page) throw new Error('No connection');

            loaded.push(name);
        },
    }),
}));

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

    test.each([['/dashboard', ['Dashboard']], ['/venues', ['VenuesPage']], ['/welcome', []]])('%s fetches %j', async (path, expected) => {
        await preloadEntryPage(path);

        expect(loaded).toEqual(expected);
    });

    test('a lost connection does not stop the start of the app', async () => {
        failing.page = 'Dashboard';

        await expect(preloadEntryPage('/dashboard')).resolves.toBeUndefined();
    });
});
