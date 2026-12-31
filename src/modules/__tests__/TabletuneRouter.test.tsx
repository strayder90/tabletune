import {act, render} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {selectAuthInitialized, selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';

import TabletuneRouter from '../../TabletuneRouter';

const preloadOtherPages = vi.hoisted(() => vi.fn<(signal: AbortSignal) => void>());
const login = vi.hoisted(() => ({isAuthenticated: false, isInitialized: false}));

vi.mock('@modules/routes', () => ({RoutesConfig: [{path: '*', element: 'Page'}], preloadOtherPages}));
vi.mock('@redux/authentication/authenticationSelectors', () => ({selectAuthInitialized: vi.fn(), selectIsAuthenticated: vi.fn()}));
vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => (selector === selectIsAuthenticated && login.isAuthenticated)
        || (selector === selectAuthInitialized && login.isInitialized),
}));

describe('fetching the other pages in the background', () => {
    let client: QueryClient;
    const app = () => <QueryClientProvider client={client}><MemoryRouter><TabletuneRouter /></MemoryRouter></QueryClientProvider>;
    const pass = (milliseconds: number) => act(() => vi.advanceTimersByTimeAsync(milliseconds));

    beforeEach(() => {
        vi.useFakeTimers();
        preloadOtherPages.mockClear();
        client = new QueryClient();
        Object.assign(login, {isAuthenticated: false, isInitialized: false});
    });

    afterEach(() => {
        client.clear();
        vi.useRealTimers();
    });

    test('starts a while after the session is confirmed, so the first page comes first', async () => {
        // The phone remembers the login, but Firebase has not confirmed it yet.
        login.isAuthenticated = true;
        const {rerender} = render(app());

        await pass(10_000);
        expect(preloadOtherPages).not.toHaveBeenCalled();

        login.isInitialized = true;
        rerender(app());
        await pass(500);
        expect(preloadOtherPages).not.toHaveBeenCalled();
        await pass(5000);
        expect(preloadOtherPages).toHaveBeenCalledTimes(1);
    });

    test('leaves a slow connection to the data of the page, however long that takes, and makes way for the next page', async () => {
        const load = (name: string, seconds: number) => client.prefetchQuery({
            queryKey: [name], queryFn: () => new Promise((resolve) => { setTimeout(() => resolve(name), seconds * 1000); }),
        });

        Object.assign(login, {isAuthenticated: true, isInitialized: true});
        void load('bookings', 30);
        render(app());
        await pass(29_000);
        expect(preloadOtherPages).not.toHaveBeenCalled();

        await pass(4000);
        expect(preloadOtherPages).toHaveBeenCalledTimes(1);
        const [signal] = preloadOtherPages.mock.lastCall!;

        expect(signal.aborted).toBe(false);
        void load('tables', 1);
        await pass(500);
        expect(signal.aborted).toBe(true);

        await pass(4000);
        expect(preloadOtherPages).toHaveBeenCalledTimes(2);
    });

    test('never starts for somebody who only looks at the login form', async () => {
        login.isInitialized = true;
        render(app());
        await pass(60_000);
        expect(preloadOtherPages).not.toHaveBeenCalled();
    });
});
