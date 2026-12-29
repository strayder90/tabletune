import {render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {describe, expect, test, vi} from 'vitest';

import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';

const auth = vi.hoisted(() => ({authInitialized: true, isAuthenticated: true}));

vi.mock('@redux/hooks', () => ({
    useAppSelector: (selector: (state: unknown) => unknown) => selector({authentication: {...auth, user: {uid: 'u'}}}),
}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({data: {id: 'u'}, isLoading: false})}));

function LoginPage({name}: {name: string}) {
    const {state} = useLocation();

    return <div>{`${name}, then back to ${state?.from.pathname}`}</div>;
}

function open(state: typeof auth, redirectTo?: string) {
    Object.assign(auth, state);
    render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <Routes>
                <Route path='/' element={<LoginPage name='Login' />} />
                <Route path='/custom-login' element={<LoginPage name='Custom login' />} />
                <Route element={<AuthorizationGuard redirectTo={redirectTo} />}>
                    <Route path='/dashboard' element={<div>The app</div>} />
                </Route>
            </Routes>
        </MemoryRouter>
    );
}

describe('AuthorizationGuard', () => {
    test('shows neither the app nor the login until it is known whether somebody is logged in', () => {
        open({authInitialized: false, isAuthenticated: false});

        expect(screen.getByRole('progressbar', {name: 'Loading'})).toBeInTheDocument();
        expect(screen.queryByText('The app')).not.toBeInTheDocument();
        expect(screen.queryByText(/login/i)).not.toBeInTheDocument();
    });

    test('sends somebody who is not logged in to the login, which knows where they wanted to go', () => {
        open({authInitialized: true, isAuthenticated: false});

        expect(screen.getByText('Login, then back to /dashboard')).toBeInTheDocument();
        expect(screen.queryByText('The app')).not.toBeInTheDocument();
    });

    test('opens the app for somebody who is logged in', () => {
        open({authInitialized: true, isAuthenticated: true});

        expect(screen.getByText('The app')).toBeInTheDocument();
    });

    test('can send to another login page', () => {
        open({authInitialized: true, isAuthenticated: false}, '/custom-login');

        expect(screen.getByText('Custom login, then back to /dashboard')).toBeInTheDocument();
    });
});
