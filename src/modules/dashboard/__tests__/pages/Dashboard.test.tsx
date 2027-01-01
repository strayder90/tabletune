import React from 'react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, act, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

// eslint-disable-next-line import/order
import {ThemeProvider} from '@utils/mui';
import type {DashboardMetricCard, UseDashboardOverviewResult} from '@modules/dashboard/types';
import {DASHBOARD_TICK_MS} from '@modules/dashboard/utils/dashboardOverview';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {eventTimes} from '@/testing/eventTimes';
import {formatDateMedium} from '@/utils/date-utils';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import Dashboard from '@modules/dashboard/pages/Dashboard';

const mockUseAppSelector = vi.hoisted(() => vi.fn());
const mockUseTrialDaysLeft = vi.hoisted(() => vi.fn<() => number | null>(() => null));
const mockUseOwnedOrganization = vi.hoisted(() => vi.fn());
const mockUseDashboardActions = vi.hoisted(() => vi.fn());
const mockUseDashboardOverview = vi.hoisted(() => vi.fn());
const mockUseReservationsByEvent = vi.hoisted(() => vi.fn());
const mockNavigate = vi.hoisted(() => vi.fn());
const mockUsePermissionGate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
    useAppDispatch: vi.fn(() => vi.fn()),
}));

vi.mock('@redux/authentication/authenticationSelectors', () => ({
    selectUser: vi.fn(),
}));

vi.mock('@redux/venue/VenueSlice', () => ({
    selectVenue: (id: string) => ({type: 'venue/selectVenue', payload: id}),
}));

vi.mock('@modules/dashboard/hooks/useDashboardActions', () => ({
    useDashboardActions: mockUseDashboardActions,
}));

vi.mock('@modules/dashboard/hooks/useDashboardOverview', () => ({
    useDashboardOverview: mockUseDashboardOverview,
}));

const mountRestaurant = vi.hoisted(() => vi.fn());
vi.mock('@modules/dashboard/components/RestaurantDashboard', async () => {
    const {useEffect} = await import('react');

    return {default: function RestaurantDashboard({isUndecided}: {isUndecided?: boolean}) {
        useEffect(() => { mountRestaurant(); }, []);

        return isUndecided ? <div role='progressbar' /> : <div data-testid='restaurant-dashboard'>Restaurant service</div>;
    }};
});

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({
        id: 'venue-1',
        name: 'Club Exclusive',
        isLoading: false,
        venues: [{id: 'venue-1', name: 'Club Exclusive'}],
    }),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservationsByEvent: mockUseReservationsByEvent,
}));

vi.mock('@/hooks/organizations.hooks', () => ({useTrialDaysLeft: mockUseTrialDaysLeft, useOwnedOrganization: mockUseOwnedOrganization}));

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: mockUsePermissionGate,
}));

function DrawerStateObserver(): React.JSX.Element {
    const {isDrawerOpen} = useDrawer();

    return <div data-testid='drawer-state'>{String(isDrawerOpen)}</div>;
}

const defaultActions = {
    handleLogout: vi.fn(),
    handleOpenEventFloor: vi.fn(),
    isLoggingOut: false,
    logoutError: null,
};

function makeMetric(overrides: Partial<DashboardMetricCard> & {id: string}): DashboardMetricCard {
    return {
        label: 'Metric',
        value: '0',
        description: 'Metric description',
        tone: 'primary',
        ...overrides,
    };
}

const emptyOverview: UseDashboardOverviewResult = {
    failure: null,
    venueId: 'venue-1',
    dayToDayBusiness: true,
    mode: {hours: {dayToDayBusiness: true, timeZone: 'UTC'}, now: Date.now(), isEventLive: false},
    operations: {tab: 'day', event: null, setTab: vi.fn(), showTabs: false, isDayClosed: false, cancelledEvent: null},
    activeEvent: null,
    metrics: [
        makeMetric({id: 'metric-reservations', label: 'Reservations', value: '0'}),
        makeMetric({id: 'metric-guests', label: 'Expected Guests', value: '0'}),
        makeMetric({id: 'metric-occupancy', label: 'Average Occupancy', value: '0%'}),
        makeMetric({id: 'metric-vip', label: 'VIP Tables', value: '0'}),
    ],
    feedItems: [],
    floorMap: null,
    tables: [],
    statusMap: {},
    bookings: [],
    guests: [],
    isLoading: false,
    isError: false,
    unknown: {bookings: false, tables: false},
    retry: vi.fn(),
};

const activeOverview: UseDashboardOverviewResult = {
    ...emptyOverview,
    mode: {...emptyOverview.mode, isEventLive: true},
    activeEvent: {
        id: 'evt-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        name: 'Neon Night',
        description: '',
        ...eventTimes(),
        floorMapSnapshotId: 'snap-1',
        status: 'confirmed',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
    },
    metrics: [
        makeMetric({id: 'metric-reservations', label: 'Reservations', value: '12'}),
        makeMetric({id: 'metric-guests', label: 'Expected Guests', value: '80'}),
        makeMetric({id: 'metric-occupancy', label: 'Average Occupancy', value: '65%'}),
        makeMetric({id: 'metric-vip', label: 'VIP Tables', value: '3'}),
    ],
    feedItems: [
        {
            id: 'item-1',
            title: 'Reservation created',
            statusLabel: 'Confirmed',
            tableLabel: 'Table 1',
            guestsCount: 4,
            guestName: 'Unknown',
            time: new Date().toISOString(),
            tone: 'confirmed',
            isWalkIn: false,
        },
    ],
};

function renderDashboardUi(): React.JSX.Element {
    return (
        <MemoryRouter>
            <DrawerContextProvider>
                <ThemeProvider>
                    <Dashboard />
                    <DrawerStateObserver />
                </ThemeProvider>
            </DrawerContextProvider>
        </MemoryRouter>
    );
}

function renderDashboard() {
    return render(renderDashboardUi());
}

/**
 * happy-dom's getComputedStyle does not resolve responsive sx values, so
 * assert against the emotion-generated stylesheet rules for the element's
 * class instead (same pattern as EventFloorPreview.test.tsx). This variant
 * descends into @media rules to read breakpoint-specific values. Emotion
 * emits the xs base value as a `(min-width:0px)` media rule, so the base
 * value is read with minWidthPx = 0. Static (non-responsive) properties are
 * emitted in the element's base rule, so the @media pass falls back to the
 * base rule when no breakpoint value matches (locks static invariants such
 * as align-items and min-width too).
 */
function getMediaRuleStyle(element: HTMLElement, property: string, minWidthPx: number): string | null {
    const className = element.className.split(' ').pop();

    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (!(rule instanceof CSSMediaRule)) {
                continue;
            }

            if (!rule.conditionText.includes(`min-width:${minWidthPx}px`)) {
                continue;
            }

            for (const innerRule of Array.from(rule.cssRules)) {
                if (innerRule instanceof CSSStyleRule && innerRule.selectorText.includes(String(className))) {
                    const value = innerRule.style.getPropertyValue(property);

                    if (value) {
                        return value;
                    }
                }
            }
        }
    }

    // Fallback: static (non-responsive) properties live in the element's base rule
    for (const sheet of Array.from(document.styleSheets)) {
        let cssRules: CSSRule[];

        try {
            cssRules = Array.from(sheet.cssRules);
        } catch {
            continue;
        }

        for (const rule of cssRules) {
            if (rule instanceof CSSStyleRule && rule.selectorText.includes(String(className))) {
                const value = rule.style.getPropertyValue(property);

                if (value) {
                    return value;
                }
            }
        }
    }

    return null;
}

describe('Dashboard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseAppSelector.mockReturnValue(null);
        mockUseDashboardActions.mockReturnValue(defaultActions);
        mockUseDashboardOverview.mockReturnValue(emptyOverview);
        mockUseReservationsByEvent.mockReturnValue({data: []});
        // Default: a role carrying `activityLogs.view`, so the recent-activity
        // card renders for the pre-existing layout assertions. Suites asserting
        // the capability gate override this.
        mockUsePermissionGate.mockReturnValue(createPermissionGate());
    });

    describe('the end of the free trial', () => {
        afterEach(() => {
            mockUseTrialDaysLeft.mockReturnValue(null);
        });

        test.each([
            [7, 'Your free trial ends in 7 days'],
            [1, 'Your free trial ends in 1 day'],
            [0, 'Your free trial has ended'],
        ])('warns with %i days to go, and leads to the plans', (days, title) => {
            mockUseTrialDaysLeft.mockReturnValue(days);
            renderDashboard();

            expect(screen.getByText(title)).toBeInTheDocument();
            expect(screen.getByRole('link', {name: 'See plans'})).toHaveAttribute('href', '/pricing');
        });

        test('stops asking once the owner has requested a plan', () => {
            mockUseTrialDaysLeft.mockReturnValue(2);
            mockUseOwnedOrganization.mockReturnValueOnce({requestedPlan: 'pro'});
            renderDashboard();

            expect(screen.getByText(/We have your request for a plan/)).toBeInTheDocument();
            expect(screen.queryByRole('link', {name: 'See plans'})).not.toBeInTheDocument();
        });

        test.each([8, null])('does not disturb with %s days to go', (days) => {
            mockUseTrialDaysLeft.mockReturnValue(days);
            renderDashboard();

            expect(screen.queryByText(/Your free trial/)).not.toBeInTheDocument();
        });
    });

    test('does not mount the desktop header on a phone', () => {
        const match = window.matchMedia.bind(window);
        const media = vi.spyOn(window, 'matchMedia').mockImplementation(query => {
            const result = match(query);

            Object.defineProperty(result, 'matches', {value: query.includes('max-width'), configurable: true});
            return result;
        });

        try {
            renderDashboard();
            expect(screen.getByTestId('dashboard-sticky-header')).toBeEmptyDOMElement();
            expect(screen.getByRole('heading', {name: 'Overview'})).toBeInTheDocument();
        } finally {
            media.mockRestore();
        }
    });

    test('renders overview section', () => {
        renderDashboard();

        // "Overview" appears both as a heading and as the MobileBottomNav button
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
    });

    test('links to the schedule in day to day, only for roles that may open it', () => {
        const scheduleLink = () => screen.queryByRole('link', {name: 'Open schedule'});
        const day = renderDashboard();
        expect(scheduleLink()).toHaveAttribute('href', '/operations/schedule');
        day.unmount();

        mockUsePermissionGate.mockReturnValue(createDenyAllGate());
        const denied = renderDashboard();
        expect(scheduleLink()).not.toBeInTheDocument();
        denied.unmount();

        mockUsePermissionGate.mockReturnValue(createPermissionGate());
        mockUseDashboardOverview.mockReturnValue(activeOverview);
        renderDashboard();
        expect(scheduleLink()).not.toBeInTheDocument();
    });

    test('DashboardRoot reserves mobile bottom nav clearance with a safe-area-aware fallback pair', () => {
        renderDashboard();

        // happy-dom cannot resolve env()/max() to pixels, so assert the emitted CSS
        // declaration pair for MOBILE_NAV_LIFT: plain '92px' first (legacy Safari
        // fallback), then the max(92px, calc(76px + env(...))) clearance — last valid wins.
        const injectedCss = Array.from(document.querySelectorAll('style'))
            .map((styleElement) => styleElement.textContent ?? '')
            .join('');

        expect(injectedCss).toContain('max(92px, calc(76px + env(safe-area-inset-bottom)))');
        expect(injectedCss).toContain('padding-bottom:92px;padding-bottom:max(92px, calc(76px + env(safe-area-inset-bottom)))');

        // Safe-area top pair: plain 16px fallback first, then the inset-aware calc
        expect(injectedCss).toContain('padding-top:16px;padding-top:calc(16px + env(safe-area-inset-top))');
    });

    test('sticky header offsets below the safe-area inset on tablet but keeps desktop top', () => {
        renderDashboard();

        const header = screen.getByTestId('dashboard-sticky-header');

        // Static position sticks; hidden on phones, visible from sm up
        expect(getMediaRuleStyle(header, 'position', 0)).toBe('sticky');
        expect(getMediaRuleStyle(header, 'display', 0)).toBe('none');
        expect(getMediaRuleStyle(header, 'display', 600)).toBe('block');

        // The sm calc rule is emitted AFTER the xs/md base rules, so obj2 must
        // re-declare md:12 — otherwise the sm calc rule would win at md+ via
        // media-rule ordering and desktop would inherit the inset offset.
        expect(getMediaRuleStyle(header, 'top', 0)).toBe('8px');
        // z-index is static (not breakpoint-conditional) — locked at 30 on all viewports
        expect(getMediaRuleStyle(header, 'z-index', 0)).toBe('30');
        // happy-dom's CSSOM cannot resolve env() inside calc(), so the sm rule
        // is asserted against the raw injected CSS text (scoped to this class).
        const cls = header.className.split(' ').pop();
        const rawCss = Array.from(document.querySelectorAll('style[data-emotion]'))
            .map((styleElement) => styleElement.textContent ?? '')
            .join('\n');

        expect(rawCss).toContain(`@media (min-width:600px){.${cls}{top:calc(8px + env(safe-area-inset-top));`);
        expect(getMediaRuleStyle(header, 'top', 600)).toBe('calc(8px + env(safe-area-inset-top))');
        expect(getMediaRuleStyle(header, 'top', 900)).toBe('12px');
    });

    test('shows event empty state when day-to-day operations are disabled', () => {
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, dayToDayBusiness: false});
        renderDashboard();
        expect(screen.queryByText('Restaurant service')).not.toBeInTheDocument();
        expect(screen.getByRole('alert')).toHaveTextContent('No upcoming event');
        expect(screen.getByRole('link', {name: 'Events'})).toHaveAttribute('href', '/operations/events');
    });

    test('renders restaurant service when there are no active events', () => {
        renderDashboard();

        expect(screen.getByText('Club Exclusive')).toBeInTheDocument();
        // "Overview" appears both as a heading and as the MobileBottomNav button
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText('Restaurant service')).toBeInTheDocument();
        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
        expect(screen.queryByText('Average Occupancy')).not.toBeInTheDocument();
        // Feed header is gated on the active event — hidden in the empty state
        expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();
        expect(screen.queryByText('Real-time event operations and recent activity.')).not.toBeInTheDocument();

        // LIVE STATUS card is gated on the active event — hidden in the empty state
        expect(screen.queryByTestId('dashboard-live-status')).not.toBeInTheDocument();
        expect(screen.queryByText('LIVE STATUS')).not.toBeInTheDocument();

        // Header: event row hidden, day row always visible, subtitle without "snapshot"
        expect(screen.queryByText('Neon Night')).not.toBeInTheDocument();
        expect(screen.queryByTestId('EventOutlinedIcon')).not.toBeInTheDocument();
        expect(within(screen.getByText(/Today's operations/).parentElement!).getByTestId('CalendarMonthOutlinedIcon')).toBeInTheDocument();
        expect(screen.queryByText(/snapshot/)).not.toBeInTheDocument();
    });

    test('renders stat cards, floor preview, and live feed when an active event exists', async () => {
        mockUseDashboardOverview.mockReturnValue(activeOverview);

        renderDashboard();

        expect(screen.getByText('Average Occupancy')).toBeInTheDocument();
        expect(screen.getByText('65%')).toBeInTheDocument();
        expect(await screen.findByText('FLOOR PREVIEW')).toBeInTheDocument();
        // Two feed headings render: one desktop (header row) + one mobile (grid copy), display-gated
        expect(screen.getAllByText('Live Operations Feed')).toHaveLength(2);
        expect(screen.getAllByText('Real-time event operations and recent activity.')).toHaveLength(2);
        expect(screen.getByText('RECENT ACTIVITY')).toBeInTheDocument();
        expect(screen.getByText('Reservation created')).toBeInTheDocument();
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
        expect(screen.getByText('Table 1')).toBeInTheDocument();
        expect(screen.getByText('4 guests')).toBeInTheDocument();
        expect(screen.getByText('Unknown')).toBeInTheDocument();
        // "Reservations" appears as a stat card label and as the MobileBottomNav button
        expect(screen.getAllByText('Reservations').length).toBeGreaterThanOrEqual(1);
        expect(screen.queryByText('No data to show')).not.toBeInTheDocument();

        // Header: event row (icon + name) and day row render; subtitle without "snapshot"
        // ('Neon Night' and the EventOutlined icon also appear in the LIVE STATUS card rows)
        expect(screen.getAllByText('Neon Night').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByTestId('EventOutlinedIcon').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByTestId('CalendarMonthOutlinedIcon')).toBeInTheDocument();
        expect(screen.getByText(/Today's operations/)).toBeInTheDocument();
        expect(screen.queryByText(/snapshot/)).not.toBeInTheDocument();

        // DOM order: event row precedes the day row (header instance, not the card row)
        const eventRow = screen.getAllByText('Neon Night')[0];
        expect(eventRow.nextElementSibling).toHaveTextContent(formatDateMedium(activeOverview.activeEvent!.startDate));
        const dayRow = screen.getByText(/Today's operations/);
        expect(eventRow.compareDocumentPosition(dayRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    describe('day to day and event tabs', () => {
        const setTab = vi.fn();
        const upcoming = {...activeOverview.activeEvent!, ...eventTimes(48)};
        const operations = {tab: 'day' as const, event: upcoming, setTab, showTabs: true, isDayClosed: false, cancelledEvent: null};

        beforeEach(() => setTab.mockClear());

        test('opens on the day to day and lets people look at the event ahead of time', () => {
            mockUseDashboardOverview.mockReturnValue({...emptyOverview, operations});
            renderDashboard();

            expect(screen.getByRole('button', {name: /^Day to day/})).toHaveAttribute('aria-pressed', 'true');
            expect(screen.getAllByRole('link', {name: 'Open schedule'})).toHaveLength(1);
            fireEvent.click(screen.getByRole('button', {name: 'Event'}));
            expect(setTab).toHaveBeenCalledWith('event');
        });

        test('keeps the tabs in place while the other half loads', () => {
            mockUseDashboardOverview.mockReturnValue({...emptyOverview, operations, isLoading: true});
            renderDashboard();

            expect(screen.getByRole('progressbar')).toBeInTheDocument();
            expect(screen.getByRole('button', {name: 'Event'})).toBeInTheDocument();
        });

        test('closes the day to day tab after working hours', () => {
            mockUseDashboardOverview.mockReturnValue({
                ...activeOverview, activeEvent: upcoming, mode: emptyOverview.mode, operations: {...operations, tab: 'event', isDayClosed: true},
            });
            renderDashboard();

            expect(screen.getByRole('button', {name: /^Day to day/})).toBeDisabled();
            // Until the event starts these are not today's operations.
            expect(screen.queryByText(/Today's operations/)).not.toBeInTheDocument();
        });

        test('keeps the day to day open and closes the event tab when tonight is cancelled', () => {
            mockUseDashboardOverview.mockReturnValue({
                ...emptyOverview, operations: {...operations, event: null, cancelledEvent: {...upcoming, name: 'Called Off', status: 'cancelled'}},
            });
            renderDashboard();

            expect(screen.getByRole('button', {name: 'Event'})).toBeDisabled();
            expect(screen.getByRole('button', {name: /^Day to day/})).toBeEnabled();
        });
    });

    test('renders the two-column desktop layout grid when an active event exists', async () => {
        mockUseDashboardOverview.mockReturnValue(activeOverview);

        renderDashboard();

        const grid = screen.getByTestId('dashboard-active-grid');
        const metricsGrid = screen.getByTestId('dashboard-metrics-grid');
        const liveStatusItem = screen.getByTestId('dashboard-live-status');
        const floorItem = screen.getByTestId('dashboard-floor-preview');
        const recentActivityItem = screen.getByTestId('dashboard-recent-activity');

        // Active grid: 2fr/1fr at lg (1200px), single column below lg
        expect(getMediaRuleStyle(grid, 'grid-template-columns', 1200)).toBe('minmax(0, 2fr) minmax(0, 1fr)');
        expect(getMediaRuleStyle(grid, 'grid-template-columns', 0)).toBe('1fr');

        // gap: 16px at lg, 24px below; align-items start; min-width 0 on grid children
        expect(getMediaRuleStyle(grid, 'gap', 1200)).toBe('16px');
        expect(getMediaRuleStyle(grid, 'gap', 0)).toBe('24px');
        expect(getMediaRuleStyle(grid, 'align-items', 0)).toBe('start');
        // Row 1 is genuinely equal-height: BOTH grid items stretch, so the row
        // height = max(metrics grid, LIVE STATUS card) with no dead space below
        // the shorter item (designer fix)
        expect(getMediaRuleStyle(metricsGrid, 'align-self', 0)).toBe('stretch');
        expect(getMediaRuleStyle(liveStatusItem, 'align-self', 0)).toBe('stretch');
        expect(getMediaRuleStyle(recentActivityItem, 'align-self', 0)).toBe('stretch');
        expect(getMediaRuleStyle(metricsGrid, 'min-width', 0)).toBe('0');
        expect(getMediaRuleStyle(liveStatusItem, 'min-width', 0)).toBe('0');
        expect(getMediaRuleStyle(floorItem, 'min-width', 0)).toBe('0');
        expect(getMediaRuleStyle(recentActivityItem, 'min-width', 0)).toBe('0');

        // Metrics grid: 2×2 at ALL breakpoints (xs through xl). grid-template-columns
        // is now static (no responsive object), so the @media pass finds no
        // breakpoint rule and the helper falls back to the base rule — the same
        // value at 0px, 600px, and 1536px, and no 4-across override at xl.
        expect(getMediaRuleStyle(metricsGrid, 'grid-template-columns', 0)).toBe('repeat(2, minmax(0, 1fr))');
        expect(getMediaRuleStyle(metricsGrid, 'grid-template-columns', 600)).toBe('repeat(2, minmax(0, 1fr))');
        expect(getMediaRuleStyle(metricsGrid, 'grid-template-columns', 1536)).toBe('repeat(2, minmax(0, 1fr))');

        // Metrics grid is a direct grid child; LIVE STATUS wrapper holds the live card,
        // Recent Activity wrapper holds the feed card
        expect(grid.contains(metricsGrid)).toBe(true);
        expect(within(liveStatusItem).getByText('LIVE STATUS')).toBeInTheDocument();
        expect(within(recentActivityItem).getByText('RECENT ACTIVITY')).toBeInTheDocument();
        // Header divider under "Latest updates from today" (scoped — Floor Preview also renders a Divider)
        expect(within(recentActivityItem).getByRole('separator')).toBeInTheDocument();
        expect(within(recentActivityItem).getByText('Reservation created')).toBeInTheDocument();
        expect(within(recentActivityItem).getByText('4 guests')).toBeInTheDocument();
        // Guest name renders as the row's primary line inside the recent-activity wrapper
        expect(within(recentActivityItem).getByText('Unknown')).toBeInTheDocument();
        expect(await within(floorItem).findByText('FLOOR PREVIEW')).toBeInTheDocument();

        const mobileFeedWrapper = screen.getByTestId('dashboard-feed-header-mobile');
        const desktopFeedWrapper = screen.getByTestId('dashboard-feed-header-desktop');

        // Active grid has exactly 5 DOM children: metrics, floor preview, mobile feed heading, LIVE STATUS, Recent Activity
        expect(grid.children).toHaveLength(5);

        // Below lg the cards stack in DOM order, with the floor above the feed.
        // At lg+ `order` moves the floor and Recent Activity to the second row,
        // so LIVE STATUS stands beside the metrics.
        expect(getMediaRuleStyle(floorItem, 'grid-column', 0)).toBe('1');
        expect(getMediaRuleStyle(liveStatusItem, 'grid-column', 0)).toBeNull();
        expect(getMediaRuleStyle(recentActivityItem, 'grid-column', 0)).toBeNull();
        expect(getMediaRuleStyle(mobileFeedWrapper, 'grid-column', 0)).toBeNull();
        expect(grid.children[1]).toBe(floorItem);
        expect(grid.children[2]).toBe(mobileFeedWrapper);
        expect(grid.children[3]).toBe(liveStatusItem);
        expect(getMediaRuleStyle(floorItem, 'order', 1200)).toBe('1');
        expect(getMediaRuleStyle(recentActivityItem, 'order', 1200)).toBe('1');
        expect(getMediaRuleStyle(liveStatusItem, 'order', 1200)).toBeNull();
        expect(grid.lastElementChild).toBe(recentActivityItem);

        // Dual responsive instances: the one inside the grid shows below lg, where
        // LIVE STATUS is stacked, the one in the header row from lg up.
        expect(getMediaRuleStyle(mobileFeedWrapper, 'display', 0)).toBe('block');
        expect(getMediaRuleStyle(mobileFeedWrapper, 'display', 1200)).toBe('none');
        expect(getMediaRuleStyle(desktopFeedWrapper, 'display', 0)).toBe('none');
        expect(getMediaRuleStyle(desktopFeedWrapper, 'display', 1200)).toBe('block');
        expect(getMediaRuleStyle(desktopFeedWrapper, 'min-width', 0)).toBe('0');
        expect(getMediaRuleStyle(mobileFeedWrapper, 'min-width', 0)).toBe('0');

        // The heading stands right above LIVE STATUS
        const mobileFeedTitle = within(mobileFeedWrapper).getByText('Live Operations Feed');

        expect(metricsGrid.compareDocumentPosition(mobileFeedTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(mobileFeedTitle.compareDocumentPosition(liveStatusItem) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        // Both column wrappers allow track shrink so the cards truncate cleanly
        expect(getMediaRuleStyle(liveStatusItem, 'min-width', 0)).toBe('0');
        expect(getMediaRuleStyle(recentActivityItem, 'min-width', 0)).toBe('0');

        // Header ("Overview" + desktop "Live Operations Feed") is OUTSIDE the grid;
        // the mobile feed heading is INSIDE it
        const overviewHeading = screen.getByRole('heading', {name: 'Overview'});
        const feedTitle = within(screen.getByTestId('dashboard-header-row')).getByText('Live Operations Feed');
        expect(grid.contains(overviewHeading)).toBe(false);
        expect(grid.contains(feedTitle)).toBe(false);
        expect(grid.contains(screen.getByTestId('dashboard-feed-header-mobile'))).toBe(true);

        // End-to-end DOM order below lg: Overview → feed title → metrics → floor → LIVE STATUS → Recent Activity
        const liveStatus = screen.getByText('LIVE STATUS');
        const floorPreview = screen.getByText('FLOOR PREVIEW');
        const recentActivityCard = screen.getByText('RECENT ACTIVITY');
        expect(overviewHeading.compareDocumentPosition(feedTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(feedTitle.compareDocumentPosition(metricsGrid) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(metricsGrid.compareDocumentPosition(floorPreview) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(floorPreview.compareDocumentPosition(liveStatus) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(liveStatus.compareDocumentPosition(recentActivityCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    describe('permission gates', () => {
        /** Resolves only the two dashboard section capabilities the grid gates on. */
        function sectionGate(activityLogs: boolean, floorPreview: boolean) {
            return createPermissionGate({
                hasCapability: (key) => {
                    if (key === 'activityLogs.view') {
                        return activityLogs;
                    }
                    if (key === 'floorPreview.view') {
                        return floorPreview;
                    }

                    return true;
                },
            });
        }

        // ── 4-combination matrix ──
        // | activityLogs | floorPreview | floor wrapper      | feed wrapper       | children |
        // | true         | true         | present, col '1'   | present, no rule   | 5        |
        // | false        | true         | present, '1 / -1'  | absent             | 4        |
        // | true         | false        | absent             | present, '1 / -1'  | 4        |
        // | false        | false        | absent             | absent             | 3        |

        test('given activityLogs.view + floorPreview.view, when an active event resolves, then both sections render in their own columns', () => {
            // GIVEN a role carrying both dashboard capabilities
            mockUsePermissionGate.mockReturnValue(sectionGate(true, true));
            mockUseDashboardOverview.mockReturnValue(activeOverview);

            // WHEN the dashboard renders
            renderDashboard();

            // THEN both wrappers are present, the floor takes column 1 and the
            // feed carries NO explicit rule (auto-placement lands it at r2c2)
            const grid = screen.getByTestId('dashboard-active-grid');
            const floorItem = screen.getByTestId('dashboard-floor-preview');
            const recentActivityItem = screen.getByTestId('dashboard-recent-activity');

            expect(grid.children).toHaveLength(5);
            expect(getMediaRuleStyle(floorItem, 'grid-column', 0)).toBe('1');
            expect(getMediaRuleStyle(recentActivityItem, 'grid-column', 0)).toBeNull();
            expect(recentActivityItem.compareDocumentPosition(floorItem) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
        });

        test('given floorPreview.view only, when an active event resolves, then the floor preview spans both columns and the feed is absent', () => {
            // GIVEN activity logs denied but the floor preview granted
            mockUsePermissionGate.mockReturnValue(sectionGate(false, true));
            mockUseDashboardOverview.mockReturnValue(activeOverview);

            // WHEN the dashboard renders
            renderDashboard();

            // THEN the floor section fills the row and the feed leaves no cell
            const grid = screen.getByTestId('dashboard-active-grid');
            const floorItem = screen.getByTestId('dashboard-floor-preview');

            expect(grid.children).toHaveLength(4);
            expect(getMediaRuleStyle(floorItem, 'grid-column', 0)).toBe('1/-1');
            expect(screen.queryByTestId('dashboard-recent-activity')).not.toBeInTheDocument();
        });

        test('given activityLogs.view only, when an active event resolves, then the feed spans both columns and the floor preview is absent', () => {
            // GIVEN the floor preview denied but activity logs granted
            mockUsePermissionGate.mockReturnValue(sectionGate(true, false));
            mockUseDashboardOverview.mockReturnValue(activeOverview);

            // WHEN the dashboard renders
            renderDashboard();

            // THEN the feed fills the row and the floor leaves no cell
            const grid = screen.getByTestId('dashboard-active-grid');
            const recentActivityItem = screen.getByTestId('dashboard-recent-activity');

            expect(grid.children).toHaveLength(4);
            expect(getMediaRuleStyle(recentActivityItem, 'grid-column', 0)).toBe('1/-1');
            expect(screen.queryByTestId('dashboard-floor-preview')).not.toBeInTheDocument();
        });

        test('given neither capability, when an active event resolves, then neither section renders and no orphan cell is left', () => {
            // GIVEN a role denying both section capabilities
            mockUsePermissionGate.mockReturnValue(sectionGate(false, false));
            mockUseDashboardOverview.mockReturnValue(activeOverview);

            // WHEN the dashboard renders
            renderDashboard();

            // THEN only metrics + LIVE STATUS (+ the mobile heading) remain
            const grid = screen.getByTestId('dashboard-active-grid');

            expect(grid.children).toHaveLength(3);
            expect(screen.queryByTestId('dashboard-floor-preview')).not.toBeInTheDocument();
            expect(screen.queryByTestId('dashboard-recent-activity')).not.toBeInTheDocument();
            expect(screen.getByTestId('dashboard-live-status')).toBeInTheDocument();
        });

        test('given an unresolved gate, when an active event resolves, then both sections stay hidden', () => {
            // GIVEN the role document has not settled. `usePermissionGate` fails
            // closed here (an unresolved role answers false), so both gated
            // sections are skipped rather than flashing venue/operator data.
            mockUsePermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));
            mockUseDashboardOverview.mockReturnValue(activeOverview);

            // WHEN the dashboard renders
            renderDashboard();

            // THEN both gated wrappers are absent and the rest of the overview is intact
            expect(screen.queryByTestId('dashboard-recent-activity')).not.toBeInTheDocument();
            expect(screen.queryByTestId('dashboard-floor-preview')).not.toBeInTheDocument();
            expect(screen.getByTestId('dashboard-metrics-grid')).toBeInTheDocument();
            expect(screen.getByTestId('dashboard-live-status')).toBeInTheDocument();
        });
    });

    test('renders LIVE STATUS rows from live reservations, tables, and status map', () => {
        mockUseDashboardOverview.mockReturnValue({
            ...activeOverview,
            tables: [
                {
                    id: 't-1', venueId: 'venue-1', floorMapId: 'map-1', label: 'VIP Booth A',
                    capacity: 4, shape: 'vip_booth', positionX: 100, positionY: 100,
                    width: 80, height: 60, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
                {
                    id: 't-2', venueId: 'venue-1', floorMapId: 'map-1', label: 'Round 1',
                    capacity: 6, shape: 'round', positionX: 200, positionY: 200,
                    width: 64, height: 64, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
            ],
            statusMap: {'t-1': 'occupied'},
        });
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                {status: 'checked_in', tag: null},
                {status: 'confirmed', tag: null},
                {status: 'arrived', tag: null},
                {status: 'cancelled', tag: 'Walk-in'},
                {status: 'confirmed', tag: 'Walk-in'},
                {status: 'waiting', tag: null},
            ],
        });

        renderDashboard();

        const liveStatus = screen.getByTestId('dashboard-live-status');

        expect(within(liveStatus).getByText('LIVE STATUS')).toBeInTheDocument();
        expect(within(liveStatus).getByText('Current Event')).toBeInTheDocument();
        expect(within(liveStatus).getByText('Neon Night')).toBeInTheDocument();

        // 1 checked-in of 6 total reservations (every status, no tableId filter)
        expect(within(liveStatus).getByText('1 / 6')).toBeInTheDocument();
        // 1 occupied (t-1) of 2 tables — reserved excluded
        expect(within(liveStatus).getByText('1 / 2')).toBeInTheDocument();
        // 1 vip_booth total, 1 occupied (booked) → 1 / 1
        expect(within(liveStatus).getByText('1 / 1')).toBeInTheDocument();
        // Walk-ins (1) + Waiting List (1) both render a plain "1"
        expect(within(liveStatus).getAllByText('1')).toHaveLength(2);

        // Bar rows render real progress bars (clamped 0–100)
        const bars = within(liveStatus).getAllByRole('progressbar');

        expect(bars).toHaveLength(2);
        expect(bars[0]).toHaveAttribute('aria-valuenow', '17'); // 1/6
        expect(bars[1]).toHaveAttribute('aria-valuenow', '50'); // 1/2

        // No percentages anywhere in the card
        expect(liveStatus.textContent).not.toContain('%');
    });

    test('LIVE STATUS Tables Occupied denominator excludes off-canvas tables', () => {
        mockUseDashboardOverview.mockReturnValue({
            ...activeOverview,
            floorMap: {
                id: 'map-1', venueId: 'venue-1', organizationId: 'org-1', name: 'Main Floor',
                activeMap: true, canvasWidth: 1000, canvasHeight: 800, gridStep: 48,
                backgroundColor: '#333333', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: null,
            },
            tables: [
                {
                    id: 't-1', venueId: 'venue-1', floorMapId: 'map-1', label: 'Table A',
                    capacity: 4, shape: 'round', positionX: 100, positionY: 100,
                    width: 80, height: 80, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
                {
                    id: 't-2', venueId: 'venue-1', floorMapId: 'map-1', label: 'Table B',
                    capacity: 4, shape: 'round', positionX: 300, positionY: 200,
                    width: 80, height: 80, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
                {
                    id: 't-3', venueId: 'venue-1', floorMapId: 'map-1', label: 'Table C',
                    capacity: 4, shape: 'round', positionX: 500, positionY: 300,
                    width: 80, height: 80, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
                {
                    id: 't-4', venueId: 'venue-1', floorMapId: 'map-1', label: 'Off Canvas',
                    capacity: 4, shape: 'round', positionX: 2000, positionY: 400,
                    width: 80, height: 80, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
            ],
            statusMap: {'t-1': 'occupied'},
        });

        renderDashboard();

        const liveStatus = screen.getByTestId('dashboard-live-status');

        expect(within(liveStatus).getByText('Tables Occupied')).toBeInTheDocument();
        // 4 tables in the overview but 1 sits fully outside the 1000×800 canvas —
        // the floor page clips it, so the denominator must be 3, not 4.
        expect(within(liveStatus).getByText('1 / 3')).toBeInTheDocument();
        expect(within(liveStatus).queryByText('1 / 4')).not.toBeInTheDocument();
    });

    test('recomputes LIVE STATUS rows when reservations change across a rerender', () => {
        mockUseDashboardOverview.mockReturnValue({
            ...activeOverview,
            tables: [
                {
                    id: 't-1', venueId: 'venue-1', floorMapId: 'map-1', label: 'VIP Booth A',
                    capacity: 4, shape: 'vip_booth', positionX: 100, positionY: 100,
                    width: 80, height: 60, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
                {
                    id: 't-2', venueId: 'venue-1', floorMapId: 'map-1', label: 'Round 1',
                    capacity: 6, shape: 'round', positionX: 200, positionY: 200,
                    width: 64, height: 64, rotation: 0,
                    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
                },
            ],
            statusMap: {'t-1': 'occupied'},
        });
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                {status: 'checked_in', tag: null},
                {status: 'confirmed', tag: null},
                {status: 'arrived', tag: null},
                {status: 'cancelled', tag: 'Walk-in'},
                {status: 'confirmed', tag: 'Walk-in'},
                {status: 'waiting', tag: null},
            ],
        });

        const {rerender} = renderDashboard();

        const liveStatus = screen.getByTestId('dashboard-live-status');

        // 1 checked-in of 6 total reservations
        expect(within(liveStatus).getByText('1 / 6')).toBeInTheDocument();
        expect(within(liveStatus).getAllByRole('progressbar')[0]).toHaveAttribute('aria-valuenow', '17');

        // New reservation data arrives via the direct useReservationsByEvent
        // subscription — the card must recompute on the rerender
        mockUseReservationsByEvent.mockReturnValue({
            data: [
                {status: 'checked_in', tag: null},
                {status: 'checked_in', tag: null},
                {status: 'confirmed', tag: null},
                {status: 'arrived', tag: null},
                {status: 'cancelled', tag: 'Walk-in'},
                {status: 'confirmed', tag: 'Walk-in'},
                {status: 'waiting', tag: null},
            ],
        });

        rerender(renderDashboardUi());

        const updatedLiveStatus = screen.getByTestId('dashboard-live-status');

        // 2 checked-in of 7 total reservations
        expect(within(updatedLiveStatus).getByText('2 / 7')).toBeInTheDocument();
        expect(within(updatedLiveStatus).getAllByRole('progressbar')[0]).toHaveAttribute('aria-valuenow', '29');
    });

    test('open floor map button navigates to the event floor page', async () => {
        mockUseDashboardOverview.mockReturnValue(activeOverview);

        renderDashboard();

        fireEvent.click(await screen.findByRole('button', {name: 'Open Floor Map'}));

        expect(defaultActions.handleOpenEventFloor).toHaveBeenCalledTimes(1);
        expect(defaultActions.handleOpenEventFloor).toHaveBeenCalledWith('evt-1', 'snap-1');
    });

    test('does not render the open floor map button without an active event', () => {
        renderDashboard();

        expect(screen.queryByRole('button', {name: 'Open Floor Map'})).not.toBeInTheDocument();
    });

    test('renders the header row with Overview and the active-event-gated Live Operations Feed heading', () => {
        mockUseDashboardOverview.mockReturnValue(activeOverview);

        renderDashboard();

        const headerRow = screen.getByTestId('dashboard-header-row');

        expect(within(headerRow).getByText('Overview')).toBeInTheDocument();
        expect(within(headerRow).getByText('Live Operations Feed')).toBeInTheDocument();
        expect(within(headerRow).getByText('Real-time event operations and recent activity.')).toBeInTheDocument();

        // Overview heading precedes the feed title
        const overviewHeading = within(headerRow).getByRole('heading', {name: 'Overview'});
        const feedTitle = within(headerRow).getByText('Live Operations Feed');
        expect(overviewHeading.compareDocumentPosition(feedTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        // The heading row has the columns of the cards, so the feed title sits right above LIVE STATUS
        expect(getMediaRuleStyle(headerRow, 'grid-template-columns', 1200))
            .toBe(getMediaRuleStyle(screen.getByTestId('dashboard-active-grid'), 'grid-template-columns', 1200));

        // Both heading blocks must be allowed to shrink (min-width 0) so long
        // titles don't widen their column
        const overviewBlock = overviewHeading.parentElement;

        if (!overviewBlock) {
            throw new Error('Overview heading has no parent Stack');
        }

        expect(getMediaRuleStyle(overviewBlock, 'min-width', 0)).toBe('0');

        const feedHeaderRoot = feedTitle.parentElement;

        if (!feedHeaderRoot) {
            throw new Error('Feed header title has no parent Stack');
        }

        expect(getMediaRuleStyle(feedHeaderRoot, 'min-width', 0)).toBe('0');

        // The desktop wrapper Box is a direct child of dashboard-header-row
        const desktopFeedWrapper = screen.getByTestId('dashboard-feed-header-desktop');

        expect(headerRow.contains(desktopFeedWrapper)).toBe(true);

        if (!feedHeaderRoot.parentElement) {
            throw new Error('Feed header Stack has no wrapper Box');
        }

        // The wrapper keeps min-width 0 so long titles truncate
        expect(getMediaRuleStyle(feedHeaderRoot.parentElement, 'min-width', 0)).toBe('0');
    });

    test('renders a loading spinner while the overview is loading', () => {
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, isLoading: true});

        renderDashboard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('No upcoming event')).not.toBeInTheDocument();
        // LIVE STATUS card is gated behind the loading gate — hidden while the spinner shows
        expect(screen.queryByTestId('dashboard-live-status')).not.toBeInTheDocument();
        // Feed header is gated on the active event — hidden while the spinner shows
        expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();
        expect(screen.queryByText('Real-time event operations and recent activity.')).not.toBeInTheDocument();

        // The plain heading is there from the start; the row with the tabs and the event follows with the data.
        expect(screen.getByText('Overview')).toBeInTheDocument();
        expect(screen.queryByTestId('dashboard-header-row')).not.toBeInTheDocument();
    });

    test('hides the header row and feed heading while the overview is loading even when the active event resolved', () => {
        mockUseDashboardOverview.mockReturnValue({...activeOverview, isLoading: true});

        renderDashboard();

        // The event query resolved ahead of the slower sources, but the event waits
        // for the rest: only the plain heading shows (docs/pages/dashboard.md, Loading State).
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();
        expect(screen.queryByText('Real-time event operations and recent activity.')).not.toBeInTheDocument();
        expect(screen.queryByTestId('dashboard-feed-header-mobile')).not.toBeInTheDocument();
        expect(screen.queryByTestId('dashboard-header-row')).not.toBeInTheDocument();
    });

    test('renders the feed headings alongside the error alert when the event resolved but the overview failed', () => {
        mockUseDashboardOverview.mockReturnValue({...activeOverview, isError: true});

        renderDashboard();

        expect(screen.getByText('Unable to load the overview')).toBeInTheDocument();
        // Gated on hasActiveEvent, NOT isError — both instances render
        expect(screen.getAllByText('Live Operations Feed')).toHaveLength(2);
        expect(screen.getAllByText('Real-time event operations and recent activity.')).toHaveLength(2);
        expect(screen.getByTestId('dashboard-feed-header-mobile')).toBeInTheDocument();
    });

    test.each([
        ['the day-to-day guests', {bookings: false, tables: true}, true],
        ['the guests of the event', {bookings: true, tables: true}, false],
    ])('draws no floor without %s, because taken tables would look free', (_, unknown, showsActivity) => {
        mockUseDashboardOverview.mockReturnValue({...activeOverview, isError: true, unknown});

        renderDashboard();

        expect(screen.queryByTestId('dashboard-floor-preview')).not.toBeInTheDocument();
        expect(within(screen.getByTestId('dashboard-live-status')).getByText('Tables Occupied').parentElement).toHaveTextContent('—');
        expect(screen.queryAllByTestId('dashboard-recent-activity')).toHaveLength(showsActivity ? 1 : 0);
        expect(screen.getByRole('button', {name: 'Retry'})).toBeInTheDocument();
    });

    test('leaves it to the day of the restaurant to say what is missing there', () => {
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, isError: true, unknown: {bookings: true, tables: true}});

        renderDashboard();

        expect(screen.getByTestId('restaurant-dashboard')).toBeInTheDocument();
        expect(screen.queryByText('Failed to load dashboard data.')).not.toBeInTheDocument();
    });

    // Mounted anew after a failure, it would ask for the event again and put the page back into loading, over and over.
    test('keeps the day of the restaurant in place while the page goes from loading to a failure', () => {
        mountRestaurant.mockClear();
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, isLoading: true});
        const {rerender} = renderDashboard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        mockUseDashboardOverview.mockReturnValue({...emptyOverview, isError: true, unknown: {bookings: true, tables: true}});
        rerender(renderDashboardUi());
        expect(screen.getByTestId('restaurant-dashboard')).toBeInTheDocument();
        expect(mountRestaurant).toHaveBeenCalledOnce();
    });

    test('renders an error alert when the overview fails to load', () => {
        const retry = vi.fn();

        mockUseDashboardOverview.mockReturnValue({...emptyOverview, dayToDayBusiness: false, isError: true, unknown: {bookings: true, tables: true}, retry});

        renderDashboard();

        expect(screen.getByText('Unable to load the overview')).toBeInTheDocument();
        // Nobody knows whether there is an event, so the page must not say that there is none.
        expect(screen.queryByText(/No upcoming event/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(retry).toHaveBeenCalledOnce();

        // Header stays intact alongside the error alert
        expect(screen.getAllByText('Overview').length).toBeGreaterThanOrEqual(1);
        expect(screen.getByText(/Today's operations/)).toBeInTheDocument();
        // Feed header is gated on the active event — hidden in the error state
        expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();
        expect(screen.queryByText('Real-time event operations and recent activity.')).not.toBeInTheDocument();
    });

    test('does not render the events section on dashboard', () => {
        renderDashboard();

        // Events have a dedicated page (/operations/events) — no events section here
        expect(screen.queryByText('Upcoming Events')).not.toBeInTheDocument();
        expect(screen.queryByText('Select an event to jump into floor/table management.')).not.toBeInTheDocument();
    });

    test('displays logout error alert', () => {
        mockUseDashboardActions.mockReturnValue({
            ...defaultActions,
            logoutError: 'Failed to log out',
        });

        renderDashboard();

        expect(screen.getByText('Failed to log out')).toBeInTheDocument();
        expect(screen.getAllByRole('alert')).toHaveLength(1);
    });

    test('display name uses user name when available', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: 'John',
            email: 'john@example.com',
        });

        renderDashboard();

        expect(screen.getByText('John')).toBeInTheDocument();
    });

    test('display name falls back to email when name is empty', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: '',
            email: 'john@example.com',
        });

        renderDashboard();

        expect(screen.getByText('John')).toBeInTheDocument();
    });

    test('display name falls back to default when no name or email', () => {
        mockUseAppSelector.mockReturnValue({
            uid: '1',
            name: null,
            email: null,
        });

        renderDashboard();

        expect(screen.getByText('Operator')).toBeInTheDocument();
    });

    test('refreshes feed relative times on the 30s tick', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T12:00:00.000Z'));

        mockUseDashboardOverview.mockReturnValue({
            ...activeOverview,
            feedItems: [
                {
                    id: 'item-1',
                    title: 'Reservation created',
                    statusLabel: 'Confirmed',
                    tableLabel: 'Table 1',
                    guestsCount: 4,
                    guestName: 'Unknown',
                    time: '2026-01-01T11:58:30.000Z',
                    tone: 'confirmed',
                    isWalkIn: false,
                },
            ],
        });

        try {
            renderDashboard();

            // 90s old → 1m ago
            expect(screen.getByText('1m ago')).toBeInTheDocument();

            act(() => {
                vi.advanceTimersByTime(DASHBOARD_TICK_MS);
            });

            // 120s old → 2m ago (relative time re-evaluated on the tick)
            expect(screen.getByText('2m ago')).toBeInTheDocument();
            expect(screen.queryByText('1m ago')).not.toBeInTheDocument();
        } finally {
            vi.useRealTimers();
        }
    });

    test('does not schedule the 30s tick when there is no active event', () => {
        vi.useFakeTimers();
        const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');

        try {
            renderDashboard();

            // Empty state — no feed card rendered, so the 30s tick must not be scheduled
            expect(setIntervalSpy).not.toHaveBeenCalledWith(expect.any(Function), DASHBOARD_TICK_MS);

            act(() => {
                vi.advanceTimersByTime(60_000);
            });

            // No re-render side effect: dashboard stays in the empty state
            expect(screen.getByText('Restaurant service')).toBeInTheDocument();
            // Header row (static) remains, but no feed card content or feed heading
            expect(screen.queryByText('Live Operations Feed')).not.toBeInTheDocument();
            expect(screen.queryByText('Real-time event operations and recent activity.')).not.toBeInTheDocument();
        } finally {
            setIntervalSpy.mockRestore();
            vi.useRealTimers();
        }
    });
});
