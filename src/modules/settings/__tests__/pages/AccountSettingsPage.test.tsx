import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import AccountSettingsPage from '@modules/settings/pages/AccountSettingsPage';
import type {AppUser} from '@/types/firestore';

// ── Mocks ──
const mockNavigate = vi.fn();
const mockToggleDrawer = vi.fn();
const mockCloseDrawer = vi.fn();
const mockRefetch = vi.fn();
const mockUseUser = vi.fn();
const mockUseOrganization = vi.fn();
const mockUseVenuesByIds = vi.fn();
const mockUseRole = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@redux/hooks', () => ({
    useAppSelector: () => ({uid: 'user-1'}),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUser: (...args: unknown[]) => mockUseUser(...args),
    useUpdateUser: () => ({mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false}),
}));

vi.mock('@/hooks/organizations.hooks', () => ({
    useOrganization: (...args: unknown[]) => mockUseOrganization(...args),
}));

vi.mock('@/hooks/roles.hooks', () => ({
    useRole: (...args: unknown[]) => mockUseRole(...args),
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useVenuesByIds: (...args: unknown[]) => mockUseVenuesByIds(...args),
}));

vi.mock('@modules/dashboard/hooks/useDrawer', () => ({
    useDrawer: () => ({
        isDrawerOpen: false,
        toggleDrawer: mockToggleDrawer,
        closeDrawer: mockCloseDrawer,
        openDrawer: vi.fn(),
    }),
}));

vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav({onChange}: {onChange: (value: string) => void}) {
        return (
            <div>
                <button onClick={() => onChange('menu')}>menu-action</button>
                <button onClick={() => onChange('overview')}>overview-action</button>
                <button onClick={() => onChange('events')}>events-action</button>
                <button onClick={() => onChange('reservations')}>reservations-action</button>
            </div>
        );
    },
}));

const baseUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@tabletune.test',
    phoneNumber: '+1 555 0100',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

function renderPage(): void {
    render(
        <MemoryRouter initialEntries={['/admin/settings/account']}>
            <ThemeProvider>
                <AccountSettingsPage />
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('AccountSettingsPage', () => {
    const originalMatchMedia = window.matchMedia;

    function setMatchMedia(matches: boolean): void {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches,
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;
    }

    beforeEach(() => {
        vi.clearAllMocks();
        setMatchMedia(false);
        mockUseUser.mockReturnValue({data: baseUser, isLoading: false, isError: false, refetch: mockRefetch});
        mockUseOrganization.mockReturnValue({data: {name: 'Table Tune Ltd'}});
        mockUseVenuesByIds.mockReturnValue({data: [{id: 'venue-1', name: 'The Ivy'}]});
        mockUseRole.mockReturnValue({data: {name: 'Manager', kind: 'manager'}});
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    test('shows the name of a custom role instead of the level it is stored with', () => {
        mockUseUser.mockReturnValue({data: {...baseUser, role: 'staff', roleId: 'custom-1'}, isLoading: false, isError: false, refetch: mockRefetch});
        mockUseRole.mockReturnValue({data: {name: 'Event Planner'}});

        renderPage();

        expect(screen.getByText('Event Planner')).toBeInTheDocument();
        expect(screen.queryByText('Staff')).not.toBeInTheDocument();
    });

    test('given the profile is loading, when the page renders, then only header + spinner show', () => {
        mockUseUser.mockReturnValue({data: undefined, isLoading: true, isError: false, refetch: mockRefetch});

        renderPage();

        expect(screen.getByRole('heading', {name: 'Account'})).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'Profile'})).not.toBeInTheDocument();
    });

    test('given the profile read failed, when the page renders, then a retryable error shows', () => {
        mockUseUser.mockReturnValue({data: undefined, isLoading: false, isError: true, refetch: mockRefetch});

        renderPage();

        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));

        expect(mockRefetch).toHaveBeenCalledTimes(1);
    });

    test('given the profile read settles empty, when the page renders, then a retryable error shows', () => {
        mockUseUser.mockReturnValue({data: null, isLoading: false, isError: false, refetch: mockRefetch});

        renderPage();

        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();
    });

    test('given a loaded profile, when the page renders, then the profile form and details render', () => {
        renderPage();

        expect(screen.getByRole('heading', {name: 'Account'})).toBeInTheDocument();
        expect(screen.getByText('Manage your personal profile details.')).toBeInTheDocument();

        // Editable slice
        expect(screen.getByRole('heading', {name: 'Profile'})).toBeInTheDocument();
        expect(screen.getByLabelText(/First name/)).toHaveValue('Ada');

        // Read-only slice, resolved through the sibling hooks
        expect(screen.getByRole('heading', {name: 'Account details'})).toBeInTheDocument();
        expect(screen.getByText('Table Tune Ltd')).toBeInTheDocument();
        expect(screen.getByText('The Ivy')).toBeInTheDocument();
        expect(screen.getByText('Manager')).toBeInTheDocument();
    });

    test('given a loaded profile, when the page renders, then both cards are inline with two actions and four rows', () => {
        renderPage();

        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Reset'})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Save'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();

        for (const label of ['Email', 'Role', 'Organization', 'Assigned venues']) {
            expect(screen.getByText(label)).toBeInTheDocument();
        }
    });

    test('given the signed-in uid, when the page renders, then the profile read is keyed to it', () => {
        renderPage();

        expect(mockUseUser).toHaveBeenCalledWith('user-1');
        expect(mockUseOrganization).toHaveBeenCalledWith('org-1');
        expect(mockUseVenuesByIds).toHaveBeenCalledWith(['venue-1']);
    });

    test('given the header back button, when clicked, then it returns to the settings hub', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        expect(mockNavigate).toHaveBeenCalledWith('/admin/settings');
    });

    test('given the header drawer button, when clicked, then the drawer toggles', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'Open navigation'}));

        expect(mockToggleDrawer).toHaveBeenCalledTimes(1);
    });

    // ── Mobile bottom nav ──

    test('given a mobile viewport, when the Menu action is used, then the drawer toggles and nothing navigates', () => {
        setMatchMedia(true);
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'menu-action'}));

        expect(mockToggleDrawer).toHaveBeenCalledTimes(1);
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('given a mobile viewport, when the Overview action is used, then it navigates to the dashboard', () => {
        setMatchMedia(true);
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'overview-action'}));

        expect(mockCloseDrawer).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('given a mobile viewport, when the Events action is used, then it navigates to events', () => {
        setMatchMedia(true);
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'events-action'}));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('given a mobile viewport, when the Reservations action is used, then it navigates to reservations', () => {
        setMatchMedia(true);
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'reservations-action'}));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });
});
