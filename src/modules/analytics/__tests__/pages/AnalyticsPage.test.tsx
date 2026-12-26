import React from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import AnalyticsPage from '@modules/analytics/pages/AnalyticsPage';
import type {AnalyticsPresetKey, AnalyticsVenueScope, AnalyticsViewModel} from '@modules/analytics/types';
import type {MobileSection} from '@modules/dashboard/types';

const page = vi.hoisted(() => ({
    useDrawer: vi.fn(),
    useActiveVenue: vi.fn(),
    useAnalyticsFilters: vi.fn(),
    useAnalyticsData: vi.fn(),
    useSelectVenue: vi.fn(),
    navigate: vi.fn(),
    toggleDrawer: vi.fn(),
    closeDrawer: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: page.useActiveVenue}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: page.useDrawer}));
vi.mock('@modules/analytics/hooks/useAnalyticsFilters', () => ({useAnalyticsFilters: page.useAnalyticsFilters}));
vi.mock('@modules/analytics/hooks/useAnalyticsData', () => ({useAnalyticsData: page.useAnalyticsData}));
vi.mock('@modules/venues/hooks/useSelectVenue', () => ({useSelectVenue: page.useSelectVenue}));
vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');

    return {...actual, useNavigate: () => page.navigate};
});

interface MockFilterBarProps {
    rangeError: string | null;
    venueOptions: AnalyticsVenueScope[];
    filters: {preset: AnalyticsPresetKey};
    onVenueChange: (venueId: string) => void;
    onPresetChange: (preset: AnalyticsPresetKey) => void;
    onEventChange: (eventId: string) => void;
    onCustomStartChange: (value: string) => void;
    onCustomEndChange: (value: string) => void;
    useNativeSelect?: boolean;
}

vi.mock('@modules/analytics/components/AnalyticsFilterBar', () => ({
    default: ({
        rangeError,
        venueOptions,
        filters,
        onVenueChange,
        onPresetChange,
        onEventChange,
        onCustomStartChange,
        onCustomEndChange,
        useNativeSelect,
    }: MockFilterBarProps) => (
        <div
            data-testid='analytics-filter-bar'
            data-venue-options={venueOptions.map((venue) => venue.id).join(',')}
            data-use-native-select={useNativeSelect === undefined ? 'default' : String(useNativeSelect)}
            data-preset={filters.preset}
        >
            {rangeError ? <div data-testid='analytics-range-error'>{rangeError}</div> : null}
            <button type='button' onClick={() => onVenueChange('venue-2')}>select venue-2</button>
            <button type='button' onClick={() => onPresetChange('lastWeek')}>select lastWeek</button>
            <button type='button' onClick={() => onEventChange('event-1')}>select event-1</button>
            <button type='button' onClick={() => onCustomStartChange('2026-11-01')}>select start date</button>
            <button type='button' onClick={() => onCustomEndChange('2026-11-30')}>select end date</button>
        </div>
    ),
}));
vi.mock('@modules/analytics/components/SummaryCards', () => ({
    default: () => <div data-testid='analytics-summary-cards' />,
}));
vi.mock('@modules/analytics/components/AnalyticsCharts', () => ({
    default: () => <div data-testid='analytics-charts' />,
}));
vi.mock('@modules/analytics/components/TeamPerformanceTable', () => ({
    default: () => <div data-testid='analytics-team-table' />,
}));
vi.mock('@modules/analytics/components/GuestAnalyticsCharts', () => ({
    GuestAnalyticsCharts: () => <div data-testid='analytics-guests-section' />,
}));

interface MockMobileBottomNavProps {
    value: MobileSection | null;
    isMenuActive?: boolean;
    onChange: (newValue: MobileSection) => void;
}

vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: ({value, isMenuActive, onChange}: MockMobileBottomNavProps) => (
        <div
            data-testid='mobile-bottom-nav'
            data-value={String(value)}
            data-menu-active={isMenuActive ? 'true' : 'false'}
        >
            <button type='button' onClick={() => onChange('overview')}>nav-overview</button>
            <button type='button' onClick={() => onChange('events')}>nav-events</button>
            <button type='button' onClick={() => onChange('reservations')}>nav-reservations</button>
            <button type='button' onClick={() => onChange('menu')}>nav-menu</button>
        </div>
    ),
}));

const venues: AnalyticsVenueScope[] = [
    {id: 'venue-1', name: 'Main Room', organizationId: 'org-1', ownerId: 'owner-1'},
    {id: 'venue-2', name: 'Rooftop', organizationId: 'org-2', ownerId: 'owner-2'},
];

const filters = {
    venueId: 'venue-1',
    preset: 'thisWeek' as const,
    eventId: 'all',
    customStart: '',
    customEnd: '',
};
const range = {start: '2026-11-16', end: '2026-11-18', dayCount: 3};
const model: AnalyticsViewModel = {
    range,
    summary: {
        totalReservations: 4,
        activeTeamMembers: 2,
        averagePerDay: 1.3,
        topCreator: {uid: 'u-1', label: 'Ada Lovelace', count: 2, share: 50},
    },
    trend: [{date: '2026-11-16', label: 'Nov 16', count: 4}],
    byStaff: [{uid: 'u-1', label: 'Ada Lovelace', count: 4, share: 100}],
    byEvent: [{eventId: 'event-1', label: 'Friday Night', count: 4}],
    teamRows: [{uid: 'u-1', label: 'Ada Lovelace', email: 'ada@example.com', count: 4, share: 100}],
    topGuests: [],
    guestFrequency: [],
    hasReservations: true,
};

function dataResult(overrides: Record<string, unknown> = {}) {
    return {
        venueName: 'Main Room',
        isLoading: false,
        isError: false,
        error: null,
        retry: vi.fn(),
        tenantUnresolved: false,
        viewModel: model,
        eventOptions: [{id: 'event-1', name: 'Friday Night'}],
        ...overrides,
    };
}

function renderPage() {
    return render(
        <ThemeProvider>
            <AnalyticsPage />
        </ThemeProvider>
    );
}

describe('AnalyticsPage', () => {
    // MUI useMediaQuery drives the mobile bottom-nav branch. happy-dom's
    // matchMedia is stubbed per test — desktop by default, flipped true only
    // for the mobile navigation tests (same pattern as PermissionsPage.test).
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
        page.useDrawer.mockReturnValue({
            isDrawerOpen: false,
            toggleDrawer: page.toggleDrawer,
            closeDrawer: page.closeDrawer,
        });
        page.useActiveVenue.mockReturnValue({id: 'venue-1', organizationId: 'org-1', venues});
        page.useAnalyticsFilters.mockReturnValue({
            filters,
            range,
            rangeError: null,
            setVenue: vi.fn(),
            setPreset: vi.fn(),
            setEvent: vi.fn(),
            setCustomStart: vi.fn(),
            setCustomEnd: vi.fn(),
        });
        page.useAnalyticsData.mockReturnValue(dataResult());
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    test('given a resolved active venue, when rendered, then filter state is scoped to that tenant', () => {
        // GIVEN the active venue and its organization resolved
        // WHEN the page renders
        renderPage();

        // THEN the filter hook receives both tenant IDs so it can reset on a switch
        expect(page.useActiveVenue).toHaveBeenCalledTimes(1);
        expect(page.useAnalyticsFilters).toHaveBeenCalledWith('venue-1', 'org-1');
    });

    test('given a successful load, when rendered, then the exact heading and all analytics sections appear', () => {
        // GIVEN resolved analytics data
        // WHEN the page renders
        renderPage();

        // THEN the required copy is exact and all sections are present
        expect(screen.getByTestId('analytics-page')).toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Analytics & Reports'})).toBeInTheDocument();
        expect(screen.getByText('Monitor reservation activity and understand your team\'s performance.')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-filter-bar')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-summary-cards')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-charts')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-team-table')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-guests-section')).toBeInTheDocument();

        // THEN the guest section is appended after the team table, with shipped sections unmoved
        const sectionOrder = screen.getAllByTestId(/^analytics-/)
            .map((node) => node.getAttribute('data-testid'))
            .filter((id): id is string => id !== null && [
                'analytics-summary-cards',
                'analytics-charts',
                'analytics-team-table',
                'analytics-guests-section',
            ].includes(id));
        expect(sectionOrder).toEqual([
            'analytics-summary-cards',
            'analytics-charts',
            'analytics-team-table',
            'analytics-guests-section',
        ]);
    });

    test('given loading data, when rendered, then only the loading state is shown', () => {
        // GIVEN in-flight analytics reads
        page.useAnalyticsData.mockReturnValue(dataResult({isLoading: true}));

        // WHEN the page renders
        renderPage();

        // THEN the spinner is shown instead of an incomplete dashboard
        expect(screen.getByTestId('analytics-loading')).toBeInTheDocument();
        expect(screen.queryByTestId('analytics-summary-cards')).not.toBeInTheDocument();
        expect(screen.queryByTestId('analytics-guests-section')).not.toBeInTheDocument();
    });

    test('given a failed data read, when rendered, then a retryable error is shown', () => {
        // GIVEN a failed read
        page.useAnalyticsData.mockReturnValue(dataResult({isError: true, error: new Error('denied')}));

        // WHEN the page renders
        renderPage();

        // THEN the user gets an error state instead of a blank dashboard
        expect(screen.getByTestId('analytics-error')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.queryByTestId('analytics-guests-section')).not.toBeInTheDocument();
    });

    test('given no resolved venue, when rendered, then the tenant state explains the blocker', () => {
        // GIVEN venue resolution settled without a usable tenant
        page.useAnalyticsData.mockReturnValue(dataResult({tenantUnresolved: true}));

        // WHEN the page renders
        renderPage();

        // THEN the page does not pretend there is no data
        expect(screen.getByTestId('analytics-unresolved-tenant')).toBeInTheDocument();
        expect(screen.getByText(/no active venue/i)).toBeInTheDocument();
        expect(screen.queryByTestId('analytics-guests-section')).not.toBeInTheDocument();
    });

    test('given an invalid custom range, when rendered, then inline validation replaces the data states', () => {
        // GIVEN an invalid custom range
        page.useAnalyticsFilters.mockReturnValue({
            filters: {...filters, preset: 'custom'},
            range: null,
            rangeError: 'Enter a valid start date, end date, and ordering.',
            setVenue: vi.fn(),
            setPreset: vi.fn(),
            setEvent: vi.fn(),
            setCustomStart: vi.fn(),
            setCustomEnd: vi.fn(),
        });

        // WHEN the page renders
        renderPage();

        // THEN the inline range error is visible and no dashboard sections are shown
        expect(screen.getByTestId('analytics-range-error')).toHaveTextContent('Enter a valid start date');
        expect(screen.queryByTestId('analytics-summary-cards')).not.toBeInTheDocument();
        expect(screen.queryByTestId('analytics-loading')).not.toBeInTheDocument();
        expect(screen.queryByTestId('analytics-guests-section')).not.toBeInTheDocument();
    });

    test('given no matching reservations and no roster, when rendered, then the empty state is shown', () => {
        // GIVEN a successful read with no matching reservations and no active roster
        page.useAnalyticsData.mockReturnValue(dataResult({
            viewModel: {...model, hasReservations: false, summary: {...model.summary, activeTeamMembers: 0}},
        }));

        // WHEN the page renders
        renderPage();

        // THEN the empty state explains the filter condition
        expect(screen.getByTestId('analytics-empty')).toBeInTheDocument();
        expect(screen.getByText('No reservations match the selected filters.')).toBeInTheDocument();
        expect(screen.queryByTestId('analytics-guests-section')).not.toBeInTheDocument();
    });

    test('given zero reservations but a non-empty roster, when rendered, then every report section is still shown', () => {
        // GIVEN a zero-activity window whose venue roster still has active members
        page.useAnalyticsData.mockReturnValue(dataResult({viewModel: {...model, hasReservations: false}}));

        // WHEN the page renders
        renderPage();

        // THEN the full report stays visible with zero-valued roster rows instead of the empty state
        expect(screen.queryByTestId('analytics-empty')).not.toBeInTheDocument();
        expect(screen.getByTestId('analytics-summary-cards')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-charts')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-team-table')).toBeInTheDocument();
        expect(screen.getByTestId('analytics-guests-section')).toBeInTheDocument();
    });

    test('given role-aware venues, when rendered, then the filter bar gets the list and data gets the selected scope', () => {
        // GIVEN the active venue and the venues visible to this role
        // WHEN the page renders
        renderPage();

        // THEN the initial Date range default is This week (desktop header instance)
        expect(screen.getByTestId('analytics-filter-bar')).toHaveAttribute('data-preset', 'thisWeek');

        // THEN the filter bar can only pick from that role-aware list
        expect(screen.getByTestId('analytics-filter-bar')).toHaveAttribute('data-venue-options', 'venue-1,venue-2');

        // THEN every analytics read is scoped to the selected venue descriptor
        expect(page.useAnalyticsData).toHaveBeenCalledWith(filters, range, venues[0]);
    });

    test('given a desktop viewport, when rendered, then the header filter bar uses MUI selects', () => {
        // GIVEN the desktop page header tools
        // WHEN the page renders
        renderPage();

        // THEN only the header instance opts out of the native touch pickers
        expect(screen.getByTestId('analytics-filter-bar')).toHaveAttribute('data-use-native-select', 'false');
    });

    test('given the mobile filters sheet, when opened, then its filter bar keeps native touch pickers', async () => {
        // GIVEN a mobile viewport with the filter sheet closed
        setMatchMedia(true);
        renderPage();

        // WHEN the user opens the bottom sheet
        fireEvent.click(screen.getByTestId('analytics-filters-open'));
        const sheetBar = await screen.findByTestId('analytics-filter-bar');

        // THEN the sheet instance keeps the component default instead of opting out and shows the same This week default
        expect(sheetBar).toHaveAttribute('data-use-native-select', 'default');
        expect(sheetBar).toHaveAttribute('data-preset', 'thisWeek');
        expect(screen.queryAllByTestId('analytics-filter-bar')).toHaveLength(1);
    });

    test('given the mobile filters sheet, when each filter changes, then the sheet wrappers update page-local state', async () => {
        // GIVEN an open bottom sheet with page-local filter setters
        setMatchMedia(true);
        renderPage();
        const setters = page.useAnalyticsFilters.mock.results[0].value;
        fireEvent.click(screen.getByTestId('analytics-filters-open'));
        await screen.findByTestId('analytics-filter-bar');

        // WHEN every filter is changed from inside the sheet
        fireEvent.click(screen.getByRole('button', {name: 'select venue-2'}));
        fireEvent.click(screen.getByRole('button', {name: 'select lastWeek'}));
        fireEvent.click(screen.getByRole('button', {name: 'select event-1'}));
        fireEvent.click(screen.getByRole('button', {name: 'select start date'}));
        fireEvent.click(screen.getByRole('button', {name: 'select end date'}));

        // THEN the sheet's immediate-apply wrappers run rather than global venue navigation
        expect(setters.setVenue).toHaveBeenCalledWith('venue-2');
        expect(setters.setEvent).toHaveBeenCalledWith('all');
        expect(setters.setPreset).toHaveBeenCalledWith('lastWeek');
        expect(setters.setEvent).toHaveBeenCalledWith('event-1');
        expect(setters.setCustomStart).toHaveBeenCalledWith('2026-11-01');
        expect(setters.setCustomEnd).toHaveBeenCalledWith('2026-11-30');
        expect(page.useSelectVenue).not.toHaveBeenCalled();

        // WHEN the close control is tapped
        fireEvent.click(screen.getByRole('button', {name: 'Close filters'}));

        // THEN the drawer reports itself closed to assistive technology
        await waitFor(() => expect(screen.getByRole('presentation', {hidden: true})).toHaveAttribute('aria-hidden', 'true'));
    });

    test('given a different venue chosen in the bar, when the handler runs, then only page-local filter state changes', () => {
        // GIVEN the page with its local venue filter
        renderPage();
        const setVenue = page.useAnalyticsFilters.mock.results[0].value.setVenue;
        page.navigate.mockClear();

        // WHEN a different venue is picked in the filter bar
        fireEvent.click(screen.getByRole('button', {name: 'select venue-2'}));

        // THEN the local filter changes, without a global switch or navigation
        expect(setVenue).toHaveBeenCalledWith('venue-2');
        expect(page.useSelectVenue).not.toHaveBeenCalled();
        expect(page.navigate).not.toHaveBeenCalled();
        expect(page.useActiveVenue).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('heading', {name: 'Analytics & Reports'})).toBeInTheDocument();
    });

    test('given a stale selected venue id, when rendered, then no venue scope is passed to the data hook', () => {
        // GIVEN a filter id that is no longer in the role-aware venue list
        page.useAnalyticsFilters.mockReturnValue({
            filters: {...filters, venueId: 'venue-gone'},
            range,
            rangeError: null,
            setVenue: vi.fn(),
            setPreset: vi.fn(),
            setEvent: vi.fn(),
            setCustomStart: vi.fn(),
            setCustomEnd: vi.fn(),
        });

        // WHEN the page renders
        renderPage();

        // THEN the data hook receives a null scope and can show the unresolved state
        expect(page.useAnalyticsData).toHaveBeenCalledWith(
            {...filters, venueId: 'venue-gone'},
            range,
            null
        );
    });

    test('given the standard page shell, when the Go back button is clicked, then navigation goes back once', () => {
        // GIVEN the page rendered with a standard header
        renderPage();

        // WHEN the standard back button is clicked
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        // THEN navigation returns to the previous page exactly once
        expect(page.navigate).toHaveBeenCalledTimes(1);
        expect(page.navigate).toHaveBeenCalledWith('/dashboard');
    });

    test('given a mobile viewport, when rendered, then exactly one MobileBottomNav is shown', () => {
        // GIVEN matchMedia reports a match for the mobile breakpoint
        setMatchMedia(true);

        // WHEN the page renders
        renderPage();

        // THEN a single bottom bar is rendered with overview selected and the drawer closed
        const navs = screen.getAllByTestId('mobile-bottom-nav');
        expect(navs).toHaveLength(1);
        expect(navs[0]).toHaveAttribute('data-value', 'null');
        expect(navs[0]).toHaveAttribute('data-menu-active', 'false');
    });

    test('given a viewport at sm and above, when rendered, then no MobileBottomNav is shown', () => {
        // GIVEN matchMedia reports no match for the mobile breakpoint (set in beforeEach)
        // WHEN the page renders
        renderPage();

        // THEN no bottom bar sibling is rendered
        expect(screen.queryAllByTestId('mobile-bottom-nav')).toHaveLength(0);
    });

    describe('given the mobile bottom bar', () => {
        beforeEach(() => {
            setMatchMedia(true);
        });

        test('when the Menu tab is tapped, then only the drawer toggle runs', () => {
            // GIVEN the page rendered on mobile with a closed drawer
            renderPage();

            // WHEN the Menu tab is tapped
            fireEvent.click(screen.getByRole('button', {name: 'nav-menu'}));

            // THEN the drawer toggles without navigation or an extra close
            expect(page.toggleDrawer).toHaveBeenCalledTimes(1);
            expect(page.closeDrawer).not.toHaveBeenCalled();
            expect(page.navigate).not.toHaveBeenCalled();
        });

        test('when the Events tab is tapped, then the drawer closes and events route opens', () => {
            // GIVEN the page rendered on mobile
            renderPage();

            // WHEN the Events tab is tapped
            fireEvent.click(screen.getByRole('button', {name: 'nav-events'}));

            // THEN the drawer closes and the events route is opened
            expect(page.closeDrawer).toHaveBeenCalledTimes(1);
            expect(page.navigate).toHaveBeenCalledWith('/operations/events');
            expect(page.navigate).toHaveBeenCalledTimes(1);
            expect(page.toggleDrawer).not.toHaveBeenCalled();
        });

        test('when the Reservations tab is tapped, then the drawer closes and reservations route opens', () => {
            // GIVEN the page rendered on mobile
            renderPage();

            // WHEN the Reservations tab is tapped
            fireEvent.click(screen.getByRole('button', {name: 'nav-reservations'}));

            // THEN the drawer closes and the reservations route is opened
            expect(page.closeDrawer).toHaveBeenCalledTimes(1);
            expect(page.navigate).toHaveBeenCalledWith('/operations/reservations');
            expect(page.navigate).toHaveBeenCalledTimes(1);
            expect(page.toggleDrawer).not.toHaveBeenCalled();
        });

        test('when the Overview tab is tapped, then the drawer closes and the dashboard opens', () => {
            // GIVEN the page rendered on mobile
            renderPage();

            // WHEN the Overview tab is tapped
            fireEvent.click(screen.getByRole('button', {name: 'nav-overview'}));

            // THEN the drawer closes and the fallback (dashboard) route is opened
            expect(page.closeDrawer).toHaveBeenCalledTimes(1);
            expect(page.navigate).toHaveBeenCalledWith('/dashboard');
            expect(page.navigate).toHaveBeenCalledTimes(1);
            expect(page.toggleDrawer).not.toHaveBeenCalled();
        });

        test('given an open drawer, when rendered, then the Menu tab is reported active', () => {
            // GIVEN the drawer is open
            page.useDrawer.mockReturnValue({
                isDrawerOpen: true,
                toggleDrawer: page.toggleDrawer,
                closeDrawer: page.closeDrawer,
            });

            // WHEN the page renders on mobile
            renderPage();

            // THEN the bottom bar reflects the drawer state
            expect(screen.getByTestId('mobile-bottom-nav')).toHaveAttribute('data-menu-active', 'true');
        });
    });
});
