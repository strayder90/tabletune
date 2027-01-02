import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createWrapper} from '@/hooks/__tests__/testUtils';
import {useUser} from '@/hooks/users.hooks';
import RemovedAccountGuard from '@modules/authorization/components/RemovedAccountGuard';

const mocks = vi.hoisted(() => ({getUser: vi.fn(), user: {uid: 'u', email: ''}}));

vi.mock('@/services/users', () => ({getUser: mocks.getUser}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => mocks.user}));
vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({useDashboardActions: () => ({handleLogout: vi.fn(), logoutError: null})}));

const NO_ACCESS = 'Your account has no access';

/** Reads the profile itself, as every page behind the guard does. */
function VenueSetup() {
    useUser('u');

    return <div>Set up a venue</div>;
}

function open(email: string) {
    mocks.user = {uid: 'u', email};
    render(
        <MemoryRouter initialEntries={['/onboarding']}>
            <Routes>
                <Route element={<RemovedAccountGuard />}>
                    <Route path='/onboarding' element={<VenueSetup />} />
                </Route>
            </Routes>
        </MemoryRouter>,
        {wrapper: createWrapper()}
    );
}

describe('RemovedAccountGuard', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    // Anybody can make a login, and the one of a removed colleague stays. Without a profile neither may go on.
    test('stops a login without a profile, says whom to ask and offers to log out', async () => {
        mocks.getUser.mockResolvedValue(null);
        open('nora@example.com');

        expect(await screen.findByText(NO_ACCESS)).toBeInTheDocument();
        expect(screen.getByText(/your account was removed: ask its owner/)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Log Out'})).toBeInTheDocument();
        expect(screen.queryByText('Set up a venue')).not.toBeInTheDocument();
    });

    test('lets an approved owner set up the first venue', async () => {
        mocks.getUser.mockResolvedValue({id: 'u', role: 'venue_owner'});
        open('owner@example.com');

        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
    });

    test('lets a team member with a profile through', async () => {
        mocks.getUser.mockResolvedValue({id: 'u', role: 'manager'});
        open('nora@example.com');

        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
        expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();
    });

    test('shows neither page while the profile of a team member is unknown', () => {
        mocks.getUser.mockReturnValue(new Promise(() => undefined));
        open('nora@example.com');

        expect(screen.queryByText('Set up a venue')).not.toBeInTheDocument();
        expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();
    });

    // A page behind the guard reads the profile again when it opens, so letting it open here would go round in circles.
    test('a profile that cannot be read stops at Retry, and does not call the account removed', async () => {
        mocks.getUser.mockRejectedValue(new Error('offline'));
        open('nora@example.com');

        const retry = await screen.findByRole('button', {name: 'Retry'});

        await act(() => new Promise((resolve) => { setTimeout(resolve, 100); }));
        expect(mocks.getUser).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(NO_ACCESS)).not.toBeInTheDocument();

        mocks.getUser.mockResolvedValue({id: 'u', role: 'manager'});
        fireEvent.click(retry);
        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
    });
});
