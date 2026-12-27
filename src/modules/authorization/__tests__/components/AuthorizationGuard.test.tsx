import React from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';

const mockUseAppSelector = vi.hoisted(() => vi.fn());

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectAuthInitialized: vi.fn(),
    selectIsAuthenticated: vi.fn(),
    selectUser: vi.fn(),
}));

vi.mock('@/hooks/organizations.hooks', () => ({useStartTrial: vi.fn()}));
vi.mock('@/hooks/users.hooks', () => ({useUser: () => ({data: {id: 'u'}, isLoading: false})}));

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal()),
    Outlet: function MockOutlet() {
        return <div data-testid='outlet' />;
    },
}));

function renderGuard(redirectTo?: string): void {
    render(
        <MemoryRouter initialEntries={['/dashboard']}>
            <AuthorizationGuard redirectTo={redirectTo} />
        </MemoryRouter>
    );
}

describe('AuthorizationGuard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders null when auth is not initialized', () => {
        mockUseAppSelector.mockReturnValueOnce(false).mockReturnValueOnce(false);
        renderGuard();
        expect(screen.queryByTestId('outlet')).not.toBeInTheDocument();
    });

    test('redirects to default path when not authenticated', () => {
        mockUseAppSelector.mockReturnValueOnce(false).mockReturnValueOnce(true);
        renderGuard();
        expect(screen.queryByTestId('outlet')).not.toBeInTheDocument();
    });

    test('renders outlet when authenticated', () => {
        mockUseAppSelector.mockReturnValueOnce(true).mockReturnValueOnce(true);
        renderGuard();
        expect(screen.getByTestId('outlet')).toBeInTheDocument();
    });

    test('uses custom redirectTo path', () => {
        mockUseAppSelector.mockReturnValueOnce(false).mockReturnValueOnce(true);
        renderGuard('/custom-login');
        expect(screen.queryByTestId('outlet')).not.toBeInTheDocument();
    });
});
