import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {createWrapper} from '@/hooks/__tests__/testUtils';
import {useUser} from '@/hooks/users.hooks';
import RemovedAccountGuard from '@modules/authorization/components/RemovedAccountGuard';

const mocks = vi.hoisted(() => ({getUser: vi.fn(), getOrganization: vi.fn(), user: {uid: 'u', email: ''}}));

vi.mock('@/services/users', () => ({getUser: mocks.getUser}));
vi.mock('@/services/organizations', () => ({getOrganization: mocks.getOrganization, startTrial: vi.fn()}));
vi.mock('@redux/hooks', () => ({useAppSelector: () => mocks.user}));
vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({useDashboardActions: () => ({handleLogout: vi.fn(), logoutError: null})}));

const REMOVED = 'Your account was removed';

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

    test('tells a deleted team member that the account is gone and offers to log out', async () => {
        mocks.getUser.mockResolvedValue(null);
        open('Nora@Luminus.org');

        expect(await screen.findByText(REMOVED)).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Log Out'})).toBeInTheDocument();
        expect(screen.queryByText('Set up a venue')).not.toBeInTheDocument();
    });

    test('tells a deleted colleague with a login of their own organization the same', async () => {
        mocks.getUser.mockResolvedValue(null);
        open('nora@retro.org.invalid');

        expect(await screen.findByText('Your account was removed')).toBeInTheDocument();
    });

    // Anybody can make a login, but only an approved owner has a profile.
    test('does not let a login that was never approved set up a venue', async () => {
        mocks.getUser.mockResolvedValue(null);
        open('stranger@example.com');

        expect(await screen.findByText('Your account is not ready yet')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Log Out'})).toBeInTheDocument();
        expect(screen.queryByText('Set up a venue')).not.toBeInTheDocument();
    });

    test('lets an approved owner set up the first venue', async () => {
        mocks.getUser.mockResolvedValue({id: 'u', role: 'venue_owner'});
        open('owner@example.com');

        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
    });

    test('does not keep an owner out because the organization cannot be read', async () => {
        mocks.getUser.mockResolvedValue({id: 'u', organizationId: 'u', role: 'venue_owner'});
        mocks.getOrganization.mockRejectedValue(new Error('offline'));
        open('owner@example.com');

        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
        expect(mocks.getOrganization).toHaveBeenCalled();
    });

    test('lets a team member with a profile through', async () => {
        mocks.getUser.mockResolvedValue({id: 'u', role: 'manager'});
        open('nora@luminus.org');

        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
        expect(screen.queryByText(REMOVED)).not.toBeInTheDocument();
    });

    test('shows neither page while the profile of a team member is unknown', () => {
        mocks.getUser.mockReturnValue(new Promise(() => undefined));
        open('nora@luminus.org');

        expect(screen.queryByText('Set up a venue')).not.toBeInTheDocument();
        expect(screen.queryByText(REMOVED)).not.toBeInTheDocument();
    });

    // A page behind the guard reads the profile again when it opens, so letting it open here would go round in circles.
    test('a profile that cannot be read stops at Retry, and does not call the account removed', async () => {
        mocks.getUser.mockRejectedValue(new Error('offline'));
        open('nora@luminus.org');

        const retry = await screen.findByRole('button', {name: 'Retry'});

        await act(() => new Promise((resolve) => { setTimeout(resolve, 100); }));
        expect(mocks.getUser).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(REMOVED)).not.toBeInTheDocument();

        mocks.getUser.mockResolvedValue({id: 'u', role: 'manager'});
        fireEvent.click(retry);
        expect(await screen.findByText('Set up a venue')).toBeInTheDocument();
    });
});
