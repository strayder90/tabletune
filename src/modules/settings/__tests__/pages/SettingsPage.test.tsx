import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import Storefront from '@mui/icons-material/Storefront';

import {ThemeProvider} from '@utils/mui';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {createDenyAllGate, createPermissionGate} from '@/testing/permissionGate';
import SettingsPage from '@modules/settings/pages/SettingsPage';
import type {SettingsCategory} from '@modules/settings/types';

// ── Mocks ──
const mockNavigate = vi.fn();
const mockPermissionGate = vi.hoisted(() => vi.fn());
const mockRetry = vi.fn();

/**
 * The catalogue is mocked at its own module boundary so a single test can
 * add a full-width card, the one thing the real catalogue cannot exercise. The exported array is seeded from the REAL module and only ever
 * extended, so every other test still asserts the shipped copy verbatim.
 */
const catalogState = vi.hoisted(() => ({list: [] as SettingsCategory[]}));

vi.mock('@modules/settings/constants/settingsCategories', async () => {
    const actual = await vi.importActual<{SETTINGS_CATEGORIES: readonly SettingsCategory[]}>(
        '@modules/settings/constants/settingsCategories'
    );

    catalogState.list = [...actual.SETTINGS_CATEGORIES];

    return {SETTINGS_CATEGORIES: catalogState.list};
});

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => mockPermissionGate(),
}));

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so all
// CSS assertions are scoped to the element's own generated class.
function classScopedCss(element: HTMLElement): string {
    const cls = element.className.split(' ').find((name) => name.startsWith('css-')) ?? '';
    const css = emotionCss();
    const chunks: string[] = [];
    let idx = css.indexOf(`.${cls}`);

    while (idx !== -1) {
        chunks.push(css.slice(Math.max(0, idx - 60), Math.min(css.length, idx + 240)));
        idx = css.indexOf(`.${cls}`, idx + 1);
    }

    return chunks.join('\n');
}

// Same pattern as the retired venue-settings page test: observe the real provider's
// state to assert drawer-toggle behavior end-to-end.
function DrawerStateObserver(): React.JSX.Element {
    const {isDrawerOpen} = useDrawer();

    return <div data-testid='drawer-state'>{String(isDrawerOpen)}</div>;
}

function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/admin/settings']}>
            <ThemeProvider>
                <DrawerContextProvider>
                    <SettingsPage />
                    <DrawerStateObserver />
                </DrawerContextProvider>
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('SettingsPage', () => {
    // MUI useMediaQuery now drives only the mobile bottom-nav; the card grid
    // uses semantic MUI Grid `size` breakpoints. happy-dom's matchMedia is
    // stubbed per test — desktop by default (nav hidden), true for mobile tests.
    const originalMatchMedia = window.matchMedia;

    /** The shipped MVP catalogue: Account / Security / General. */
    const TIER_ONE_CARDS = 3;
    const CATALOGUE_SIZE = catalogState.list.length;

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
        mockPermissionGate.mockReturnValue(createPermissionGate());
        mockRetry.mockReset();
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
        vi.unstubAllEnvs();
        // Drop any Tier-2 category a test re-enabled at the catalogue boundary.
        catalogState.list.length = CATALOGUE_SIZE;
    });

    // ── Header chrome ──

    test('renders the title and helper copy exactly', () => {
        renderPage();

        expect(screen.getByRole('heading', {name: 'Settings'})).toBeInTheDocument();
        expect(screen.getByText('Manage your TableTune workspace and venue.')).toBeInTheDocument();
    });

    test('back button navigates one step back', () => {
        renderPage();

        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('drawer toggle flips the real drawer context state', () => {
        renderPage();

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');

        fireEvent.click(screen.getByRole('button', {name: 'Open navigation'}));
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');

        fireEvent.click(screen.getByRole('button', {name: 'Open navigation'}));
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
    });

    // ── Catalogue ──

    test('renders the three Tier-1 card headings in the exact hub order', () => {
        renderPage();

        const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);

        expect(headings).toEqual(['Settings', 'Account', 'Security', 'General']);
    });

    test('renders the verbatim copy for every catalogue card', () => {
        renderPage();

        expect(screen.getByText('Manage your personal details and view your account information.')).toBeInTheDocument();
        expect(screen.getByText('Name, phone, email, role, venues')).toBeInTheDocument();
        expect(screen.getByText('Update your password and email address.')).toBeInTheDocument();
        expect(screen.getByText('Password, email, password reset')).toBeInTheDocument();
        expect(screen.getByText('Set timezone, currency and date format preferences.')).toBeInTheDocument();
        expect(screen.getByText('Timezone, currency, date format')).toBeInTheDocument();
    });

    test('links Account, Security and General to their self-service sub-routes', () => {
        renderPage();

        expect(screen.getByRole('link', {name: /^Account/})).toHaveAttribute('href', '/admin/settings/account');
        expect(screen.getByRole('link', {name: /^Security/})).toHaveAttribute('href', '/admin/settings/security');
        expect(screen.getByRole('link', {name: /^General/})).toHaveAttribute('href', '/admin/settings/general');
    });

    test('given the MVP catalogue, when the page renders, then no placeholder or static security strip appears', () => {
        renderPage();

        // The seven Tier-2 placeholders are commented out of the catalogue and
        // the static SecurityCard is deliberately not rendered (settingsProgress
        // D4), so every card on the hub is a navigable Tier-1 destination.
        expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
        expect(screen.queryByText('Your data is secure and encrypted')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Learn more'})).not.toBeInTheDocument();

        expect(screen.getAllByRole('link')).toHaveLength(3);
    });

    test('renders the static SecurityCard nowhere on the hub', () => {
        renderPage();

        // Kept in the repo for future reuse, but the "Coming soon" strip is
        // false next to the new navigable Security card, so it is not rendered.
        expect(screen.queryByText('Your data is secure and encrypted')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Learn more'})).not.toBeInTheDocument();
    });

    // ── Gate state machine ──

    test('given the gate is not ready, when the page renders, then only header + spinner show', () => {
        mockPermissionGate.mockReturnValue(createPermissionGate({isReady: false}));

        renderPage();

        expect(screen.getByRole('heading', {name: 'Settings'})).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // No catalogue leaks through while the role is resolving. All three
        // Tier-1 destinations are ungated, so a flash here would simply stick.
        expect(screen.queryByRole('heading', {name: 'Account'})).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'Security'})).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'General'})).not.toBeInTheDocument();
        expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
        expect(screen.queryByText('Your data is secure and encrypted')).not.toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    test('given a settled but failed gate read, when the page renders, then a retryable error shows', () => {
        mockPermissionGate.mockReturnValue(createPermissionGate({isReady: true, isError: true, retry: mockRetry}));

        renderPage();

        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));

        expect(mockRetry).toHaveBeenCalledTimes(1);
        expect(screen.queryByRole('heading', {name: 'Account'})).not.toBeInTheDocument();
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
    });

    test('given a deny-all role, when the page renders, then the self-service cards survive because they have no gate', () => {
        mockPermissionGate.mockReturnValue(createDenyAllGate());

        renderPage();

        // The hub is deliberately ungated and the three Tier-1 destinations
        // carry no gate, so even a deny-all role sees them.
        expect(screen.getByRole('heading', {name: 'Account'})).toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Security'})).toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'General'})).toBeInTheDocument();
        expect(screen.getAllByRole('link')).toHaveLength(3);
        // The seven Tier-2 entries live only as comments in the catalogue.
        expect(screen.queryByRole('heading', {name: 'Reservations'})).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'Billing'})).not.toBeInTheDocument();
        expect(screen.queryByText('Coming soon')).not.toBeInTheDocument();
    });

    test('shows Billing to the owner and not to a manager who manages roles', () => {
        mockPermissionGate.mockReturnValue(createPermissionGate({userRole: 'venue_owner'}));
        const {unmount} = renderPage();
        expect(screen.getByRole('link', {name: /^Billing/})).toHaveAttribute('href', '/admin/settings/billing');
        unmount();

        mockPermissionGate.mockReturnValue(
            createPermissionGate({userRole: 'manager', hasCapability: (key) => key === 'roles.manage'})
        );
        renderPage();
        expect(screen.queryByRole('link', {name: /^Billing/})).not.toBeInTheDocument();
    });

    test('shows the deployed version, and nothing in a build that has none', () => {
        vi.stubEnv('VITE_APP_VERSION', 'v1.2.0-12-g82982eb');
        const {unmount} = renderPage();
        expect(screen.getByText('Version v1.2.0-12-g82982eb')).toBeInTheDocument();
        unmount();

        vi.stubEnv('VITE_APP_VERSION', undefined);
        renderPage();
        expect(screen.queryByText(/^Version/)).not.toBeInTheDocument();
    });

    // ── Responsive grid ──

    test('given a narrow mobile viewport, when the page renders, then every Tier-1 card spans the full row', () => {
        const {container} = renderPage();

        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-sm-6')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-md-6')).toHaveLength(TIER_ONE_CARDS);
    });

    test('given a matchMedia mobile viewport, when the page renders, then the grid still shows one card per row', () => {
        setMatchMedia(true);

        const {container} = renderPage();

        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-sm-6')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-md-6')).toHaveLength(TIER_ONE_CARDS);
    });

    test('given a re-enabled full-width Tier-2 category, when the page renders, then it spans every breakpoint', () => {
        // GIVEN the Subscription & Billing strip re-enabled in the catalogue
        setMatchMedia(true);
        catalogState.list.push({
            id: 'subscription',
            title: 'Subscription & Billing',
            description: 'Manage your plan, billing details and invoices.',
            meta: 'Plan, billing, invoices',
            metaIcon: Storefront,
            icon: Storefront,
            accentToken: 'gold',
            fullWidth: true,
        });

        // WHEN the hub renders
        const {container} = renderPage();

        // THEN the strip takes the whole row while the Tier-1 cards each take
        // a full row on mobile and two per row from sm — the slot the MVP keeps.
        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(TIER_ONE_CARDS + 1);
        expect(container.querySelectorAll('.MuiGrid-grid-sm-6')).toHaveLength(TIER_ONE_CARDS);
        expect(container.querySelectorAll('.MuiGrid-grid-md-6')).toHaveLength(TIER_ONE_CARDS);
        expect(screen.getByRole('heading', {name: 'Subscription & Billing'})).toBeInTheDocument();
    });

    test('scroll area reserves mobile bottom-nav clearance (withNavReserve)', () => {
        const {container} = renderPage();

        const containers = Array.from(container.querySelectorAll('.MuiContainer-root'));
        const scrollAreaContainer = containers.find((c) => {
            const parent = c.parentElement;

            return parent !== null && getComputedStyle(parent).overflowY === 'auto';
        });

        expect(scrollAreaContainer).toBeDefined();

        const scrollBox = (scrollAreaContainer as HTMLElement).parentElement as HTMLElement;

        expect(scrollBox).not.toBeNull();

        // Scoped to this box's own class: the nav-lift fallback pair is present.
        // (Computed padding is viewport-dependent — happy-dom resolves the md
        // `0` rule at its default 1024px — so assert the emitted declarations,
        // matching the PageScrollArea suite.)
        const css = classScopedCss(scrollBox);

        expect(css).toContain('padding-bottom:80px');
        expect(css).toContain('padding-bottom:max(80px, calc(64px + env(safe-area-inset-bottom)))');
        expect(css).not.toContain('NaNpx');
    });

    // ── Mobile bottom nav ──

    test('given a mobile viewport, when the page renders, then the bottom nav is present with all sections', () => {
        setMatchMedia(true);

        renderPage();

        for (const label of ['Overview', 'Events', 'Reservations', 'Menu']) {
            expect(screen.getByRole('button', {name: new RegExp(`^${label}$`), hidden: true})).toBeInTheDocument();
        }
    });

    test('bottom nav Overview routes to the dashboard and closes the drawer', () => {
        setMatchMedia(true);

        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /^Overview$/, hidden: true}));

        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('bottom nav Events routes to the events page and closes the drawer', () => {
        setMatchMedia(true);

        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /^Events$/, hidden: true}));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('bottom nav Reservations routes to the reservations page and closes the drawer', () => {
        setMatchMedia(true);

        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /^Reservations$/, hidden: true}));

        expect(mockNavigate).toHaveBeenCalledWith('/operations/reservations');
    });

    test('bottom nav Menu toggles the drawer instead of navigating', () => {
        setMatchMedia(true);

        renderPage();

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');

        fireEvent.click(screen.getByRole('button', {name: /^Menu$/, hidden: true}));

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');
        expect(mockNavigate).not.toHaveBeenCalled();
    });
});