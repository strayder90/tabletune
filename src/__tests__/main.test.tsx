import {useTheme} from '@mui/material';
import {useQueryClient} from '@tanstack/react-query';
import {act, screen} from '@testing-library/react';
import {useSelector} from 'react-redux';
import {useLocation} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import type {Root} from 'react-dom/client';

const start = vi.hoisted(() => ({preloadEntryPage: vi.fn(), startSession: vi.fn()}));

vi.mock('@modules/authorization/services/startSession', () => ({startSession: start.startSession}));
vi.mock('@modules/routes', () => ({preloadEntryPage: start.preloadEntryPage}));
vi.mock('@modules/permissions/components/RoleSeedBootstrap', () => ({default: () => null}));

/** Stands where the pages are, and needs everything that pages need. */
vi.mock('../App', () => ({
    default: function Page() {
        const isAuthenticated = useSelector((state: {authentication: {isAuthenticated: boolean}}) => state.authentication.isAuthenticated);
        const {retry, networkMode} = useQueryClient().getDefaultOptions().queries ?? {};
        const hasAppTheme = 'backgroundSurface' in useTheme().palette;

        return <p>{`${useLocation().pathname} signed in: ${isAuthenticated}, app queries: ${networkMode === 'always' && typeof retry === 'function'}, app theme: ${hasAppTheme}`}</p>;
    },
}));

const rootOfPage = window as unknown as {__tabletuneRoot__?: Pick<Root, 'render' | 'unmount'>};
const viewport = () => document.querySelector<HTMLMetaElement>('meta[name="viewport"]')!.content;
const openApp = () => act(async () => { await import('../main'); });

beforeEach(() => {
    vi.resetModules();
    start.startSession.mockReset();
    start.preloadEntryPage.mockReset().mockResolvedValue(undefined);
    document.querySelector('meta[name="viewport"]')?.remove();
    // The head also holds the styles of the components, which must stay.
    document.head.insertAdjacentHTML('beforeend', '<meta name="viewport" content="width=device-width">');
    document.body.innerHTML = '<div id="root"></div>';
    window.history.replaceState(null, '', '/operations/events');
});

afterEach(() => {
    act(() => rootOfPage.__tabletuneRoot__?.unmount());
    delete rootOfPage.__tabletuneRoot__;
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe('opening the app', () => {
    test('gives the page the login, the data cache, the address and the look of the app', async () => {
        await openApp();

        expect(await screen.findByText('/operations/events signed in: false, app queries: true, app theme: true')).toBeInTheDocument();
    });

    test('starts the session once and fetches the code of the opened page before drawing it', async () => {
        await openApp();

        expect(start.startSession).toHaveBeenCalledOnce();
        expect(start.preloadEntryPage).toHaveBeenCalledExactlyOnceWith('/operations/events');
    });

    test('says what is wrong with a page that has no place for the app', async () => {
        document.body.innerHTML = '';

        await expect(import('../main')).rejects.toThrow('Root container not found');
    });

    test('draws into the root that is already there, so a hot update does not start a second app', async () => {
        const existing = {render: vi.fn(), unmount: vi.fn()};

        rootOfPage.__tabletuneRoot__ = existing;
        await openApp();

        expect(existing.render).toHaveBeenCalledOnce();
        expect(rootOfPage.__tabletuneRoot__).toBe(existing);
        expect(document.getElementById('root')).toBeEmptyDOMElement();
    });

    test('holds the offer of the browser to install the app, for the welcome page to use later', async () => {
        await openApp();
        const offer = new Event('beforeinstallprompt', {cancelable: true});

        window.dispatchEvent(offer);
        expect(offer.defaultPrevented).toBe(true);
    });
});

describe('zoom', () => {
    test.each([
        ['is locked on an iPhone, which would enlarge the page at every field', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', true],
        ['stays free on other devices', 'Mozilla/5.0 (Linux; Android 15)', false],
    ])('%s', async (_, userAgent, isLocked) => {
        vi.stubGlobal('navigator', {userAgent, maxTouchPoints: 5});
        await openApp();

        expect(viewport().includes('user-scalable=no')).toBe(isLocked);
    });
});

describe('service workers left by earlier development sessions', () => {
    test.each([
        ['are removed while developing', true, 1],
        ['stay in the released app, which needs its own to work offline', false, 0],
    ])('%s', async (_, isDev, times) => {
        const registrations = [{unregister: vi.fn()}, {unregister: vi.fn()}];

        vi.stubEnv('DEV', isDev);
        vi.stubGlobal('navigator', {userAgent: 'Chrome', maxTouchPoints: 0, serviceWorker: {getRegistrations: async () => registrations}});
        await openApp();

        for (const {unregister} of registrations) expect(unregister).toHaveBeenCalledTimes(times);
    });
});
