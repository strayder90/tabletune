import React from 'react';
import {render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {ThemeProvider} from '@utils/mui';
import AnalyticsPage from '@modules/analytics/pages/AnalyticsPage';
import type {AnalyticsViewModel} from '@modules/analytics/types';

const page = vi.hoisted(() => ({
    useDrawer: vi.fn(),
    useActiveVenue: vi.fn(),
    useAnalyticsFilters: vi.fn(),
    useAnalyticsData: vi.fn(),
}));

vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: page.useActiveVenue}));
vi.mock('@modules/dashboard/hooks/useDrawer', () => ({useDrawer: page.useDrawer}));
vi.mock('@modules/analytics/hooks/useAnalyticsFilters', () => ({useAnalyticsFilters: page.useAnalyticsFilters}));
vi.mock('@modules/analytics/hooks/useAnalyticsData', () => ({useAnalyticsData: page.useAnalyticsData}));

vi.mock('@modules/analytics/components/AnalyticsFilterBar', () => ({
    default: ({rangeError}: {rangeError: string | null}) => (
        <div data-testid='analytics-filter-bar'>
            {rangeError ? <div data-testid='analytics-range-error'>{rangeError}</div> : null}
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

const filters = {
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
    beforeEach(() => {
        vi.clearAllMocks();
        page.useDrawer.mockReturnValue({toggleDrawer: vi.fn()});
        page.useActiveVenue.mockReturnValue({id: 'venue-1', organizationId: 'org-1'});
        page.useAnalyticsFilters.mockReturnValue({
            filters,
            range,
            rangeError: null,
            setPreset: vi.fn(),
            setEvent: vi.fn(),
            setCustomStart: vi.fn(),
            setCustomEnd: vi.fn(),
        });
        page.useAnalyticsData.mockReturnValue(dataResult());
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
});
