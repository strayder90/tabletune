import {render} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {selectAuthInitialized, selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import TabletuneRouter from '@/TabletuneRouter';

const preloadOtherPages = vi.hoisted(() => vi.fn());
const login = vi.hoisted(() => ({isAuthenticated: false, isInitialized: false}));

vi.mock('@modules/routes', () => ({RoutesConfig: [{path: '*', element: 'Page'}], preloadOtherPages}));
vi.mock('@redux/authentication/authenticationSelectors', () => ({selectAuthInitialized: vi.fn(), selectIsAuthenticated: vi.fn()}));
vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: unknown) => (selector === selectIsAuthenticated && login.isAuthenticated)
        || (selector === selectAuthInitialized && login.isInitialized),
}));

const app = () => <MemoryRouter><TabletuneRouter /></MemoryRouter>;

describe('fetching the other pages in the background', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        preloadOtherPages.mockClear();
        Object.assign(login, {isAuthenticated: false, isInitialized: false});
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    test('starts a while after the session is confirmed, so the first page comes first', () => {
        // The phone remembers the login, but Firebase has not confirmed it yet.
        login.isAuthenticated = true;
        const {rerender} = render(app());

        vi.advanceTimersByTime(10_000);
        expect(preloadOtherPages).not.toHaveBeenCalled();

        login.isInitialized = true;
        rerender(app());
        vi.advanceTimersByTime(500);
        expect(preloadOtherPages).not.toHaveBeenCalled();
        vi.advanceTimersByTime(5000);
        expect(preloadOtherPages).toHaveBeenCalledTimes(1);
    });

    test('never starts for somebody who only looks at the login form', () => {
        login.isInitialized = true;
        render(app());
        vi.advanceTimersByTime(60_000);
        expect(preloadOtherPages).not.toHaveBeenCalled();
    });
});
