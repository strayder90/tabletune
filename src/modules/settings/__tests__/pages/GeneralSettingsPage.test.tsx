import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import GeneralSettingsPage from '@modules/settings/pages/GeneralSettingsPage';
import type {AppUser} from '@/types/firestore';

// ── Mocks ──
const mockNavigate = vi.fn();
const mockSetMobileSection = vi.fn();
const mockToggleDrawer = vi.fn();
const mockCloseDrawer = vi.fn();
const mockRefetch = vi.fn();
const mockUseUser = vi.fn();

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

vi.mock('@modules/dashboard/hooks/useDashboardView', () => ({
    useDashboardView: () => ({mobileSection: 'overview', setMobileSection: mockSetMobileSection}),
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
    phone: '+1 555 0100',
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
        <MemoryRouter initialEntries={['/admin/settings/general']}>
            <ThemeProvider>
                <GeneralSettingsPage />
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('GeneralSettingsPage', () => {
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
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    test('given the profile is loading, when the page renders, then only header + spinner show', () => {
        mockUseUser.mockReturnValue({data: undefined, isLoading: true, isError: false, refetch: mockRefetch});

        renderPage();

        expect(screen.getByRole('heading', {name: 'General'})).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'Preferences'})).not.toBeInTheDocument();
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

    test('given a loaded profile, when the page renders, then the preference selects and scope note render', () => {
        renderPage();

        expect(screen.getByRole('heading', {name: 'General'})).toBeInTheDocument();
        expect(screen.getByText('Set your preferences for the app.')).toBeInTheDocument();

        expect(screen.getByRole('heading', {name: 'Preferences'})).toBeInTheDocument();
        expect(screen.getByLabelText('Timezone')).toBeInTheDocument();
        expect(screen.getByLabelText('Currency')).toBeInTheDocument();
        expect(screen.getByLabelText('Date format')).toBeInTheDocument();

        // The honest scope note: nothing is applied globally yet.
        expect(
            screen.getByText("Saved to your profile. They aren't applied across the app yet.")
        ).toBeInTheDocument();
    });

    test('given the header back button, when clicked, then it returns to the settings hub', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'Back to settings'}));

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

        expect(mockSetMobileSection).toHaveBeenCalledWith('overview');
        expect(mockCloseDrawer).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('given a mobile viewport, when the Events action is used, then it navigates to events', () => {
        setMatchMedia(true);
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'events-action'}));

        expect(mockSetMobileSection).toHaveBeenCalledWith('events');
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('given a mobile viewport, when the Reservations action is used, then it navigates to reservations', () => {
        setMatchMedia(true);
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'reservations-action'}));

        expect(mockSetMobileSection).toHaveBeenCalledWith('reservations');
        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });
});
