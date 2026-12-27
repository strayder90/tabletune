import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import AdministrationGuard from '@modules/authorization/components/AdministrationGuard';
import type {PermissionGate} from '@/hooks/permissions.hooks';
import {createPermissionGate} from '@/testing/permissionGate';

const mocks = vi.hoisted(() => ({gate: vi.fn()}));

vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: mocks.gate}));

function open(gate: Partial<PermissionGate>) {
    mocks.gate.mockReturnValue(createPermissionGate(gate));
    render(
        <MemoryRouter initialEntries={['/administration']}>
            <Routes>
                <Route element={<AdministrationGuard />}><Route path='/administration' element={<div>All customers</div>} /></Route>
                <Route path='/dashboard' element={<div>Dashboard</div>} />
            </Routes>
        </MemoryRouter>
    );
}

describe('AdministrationGuard', () => {
    beforeEach(() => {
        vi.resetAllMocks();
    });

    test('lets the admin of TableTune in', () => {
        open({isBypass: true, userRole: 'super_admin'});
        expect(screen.getByText('All customers')).toBeInTheDocument();
    });

    test.each([
        ['an owner, who passes every other gate', {isBypass: true, userRole: 'venue_owner' as const}],
        ['a manager with every permission', {userRole: 'manager' as const}],
        ['an admin whose account was switched off', {isBypass: false, userRole: 'super_admin' as const}],
        ['somebody without a role', {userRole: null}],
    ])('sends %s to the dashboard', (_who, gate) => {
        open(gate);
        expect(screen.getByText('Dashboard')).toBeInTheDocument();
        expect(screen.queryByText('All customers')).not.toBeInTheDocument();
    });

    test('shows neither page while the role is unknown', () => {
        open({isReady: false, isBypass: true, userRole: 'super_admin'});
        expect(screen.queryByText('All customers')).not.toBeInTheDocument();
        expect(screen.queryByText('Dashboard')).not.toBeInTheDocument();
    });

    test('offers a retry when the role could not be read', () => {
        const retry = vi.fn();

        open({isError: true, userRole: null, retry});
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(retry).toHaveBeenCalled();
    });
});
