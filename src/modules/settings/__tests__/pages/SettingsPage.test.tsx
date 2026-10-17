import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import SettingsPage from '@modules/settings/pages/SettingsPage';

// ── Mocks ──
const mockNavigate = vi.fn();
const mockPermissionGate = vi.hoisted(() => vi.fn());
const mockSetMobileSection = vi.fn();
const mockRetry = vi.fn();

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

vi.mock('@modules/dashboard/hooks/useDashboardView', () => ({
    useDashboardView: () => ({
        mobileSection: 'overview',
        setMobileSection: mockSetMobileSection,
    }),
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
    // MUI useMediaQuery drives both the mobile bottom-nav and the two-column
    // grid breakpoints. happy-dom's matchMedia is stubbed per test — desktop
    // by default (1-col grid), flipped true only for the mobile tests.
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
        mockPermissionGate.mockReturnValue(createPermissionGate());
        mockRetry.mockReset();
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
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

        expect(mockNavigate).toHaveBeenCalledWith(-1);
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

    test('renders all 10 card headings in the exact hub order', () => {
        renderPage();

        const headings = screen.getAllByRole('heading').map((heading) => heading.textContent);

        expect(headings).toEqual([
            'Settings',
            'Venue',
            'Reservations',
            'Operations',
            'Team & Access',
            'Notifications',
            'Appearance',
            'General',
            'Integrations',
            'Subscription & Billing',
            'Your data is secure and encrypted',
        ]);
    });

    test('renders the verbatim copy for every catalogue card', () => {
        renderPage();

        expect(screen.getByText('Manage venue information, location, opening hours and general settings.')).toBeInTheDocument();
        expect(screen.getByText('Address, contact, timezone, capacity')).toBeInTheDocument();
        expect(screen.getByText('Configure booking rules, durations, limitations and reservation policies.')).toBeInTheDocument();
        expect(screen.getByText('Duration, limits, cancellations, policies')).toBeInTheDocument();
        expect(screen.getByText('Manage tables, floor rules and daily operational preferences.')).toBeInTheDocument();
        expect(screen.getByText('Table status, turnover, assignments')).toBeInTheDocument();
        expect(screen.getByText('Manage staff, roles, permissions and access control.')).toBeInTheDocument();
        expect(screen.getByText('Users, roles, permissions, invites')).toBeInTheDocument();
        expect(screen.getByText('Configure alerts and notifications for reservations and operations.')).toBeInTheDocument();
        expect(screen.getByText('Email, SMS, push, in-app alerts')).toBeInTheDocument();
        expect(screen.getByText('Customize brand, logo and visual preferences.')).toBeInTheDocument();
        expect(screen.getByText('Logo, colors, display preferences')).toBeInTheDocument();
        expect(screen.getByText('Set language, timezone, currency and other general preferences.')).toBeInTheDocument();
        expect(screen.getByText('Language, timezone, currency, formats')).toBeInTheDocument();
        expect(screen.getByText('Connect TableTune with third-party services and tools.')).toBeInTheDocument();
        expect(screen.getByText('Calendars, email, POS, webhooks')).toBeInTheDocument();
        expect(screen.getByText('View your plan, billing information and manage subscription.')).toBeInTheDocument();
        expect(screen.getByText('Plan details, billing, invoices, payments')).toBeInTheDocument();
    });

    test('links the Venue card to /venues and Team & Access to /admin/staff', () => {
        renderPage();

        expect(screen.getByRole('link', {name: /^Venue/})).toHaveAttribute('href', '/venues');
        expect(screen.getByRole('link', {name: /^Team & Access/})).toHaveAttribute('href', '/admin/staff');
    });

    test('coming-soon cards show the chip, have no href and nothing focusable', () => {
        renderPage();

        const cards = Array.from(document.querySelectorAll('.MuiCard-root'));
        const comingSoon = screen.getAllByText('Coming soon');

        // 7 catalogue placeholders + 1 security strip = 8 chips.
        expect(comingSoon).toHaveLength(8);

        const nonRoutedCards = cards.filter((card) => {
            const text = card.textContent ?? '';

            return /Reservations|Operations|Notifications|Appearance|General|Integrations|Subscription & Billing/.test(text)
                && /Coming soon/.test(text);
        });

        expect(nonRoutedCards).toHaveLength(7);

        for (const card of nonRoutedCards) {
            expect(within(card as HTMLElement).queryByRole('link')).not.toBeInTheDocument();
            expect((card as HTMLElement).querySelector('[tabindex]')).toBeNull();
            expect(getComputedStyle(card as HTMLElement).cursor).toBe('default');
        }
    });

    test('renders the security card copy with a disabled Learn more button', () => {
        renderPage();

        expect(screen.getByText('Your data is secure and encrypted')).toBeInTheDocument();
        expect(screen.getByText('We take your security and privacy seriously.')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Learn more'})).toBeDisabled();
    });

    // ── Gate state machine ──

    test('given the gate is not ready, when the page renders, then only header + spinner show', () => {
        mockPermissionGate.mockReturnValue(createPermissionGate({isReady: false}));

        renderPage();

        expect(screen.getByRole('heading', {name: 'Settings'})).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        // No catalogue leaks through while the role is resolving — including
        // the ungated coming-soon entries, which would otherwise flash and stay.
        expect(screen.queryByText('Venue')).not.toBeInTheDocument();
        expect(screen.queryByText('Team & Access')).not.toBeInTheDocument();
        expect(screen.queryByText('Reservations')).not.toBeInTheDocument();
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
        expect(screen.queryByRole('heading', {name: 'Venue'})).not.toBeInTheDocument();
    });

    test('given a role without staff READ, when the page renders, then Team & Access is hidden', () => {
        mockPermissionGate.mockReturnValue(createRoleGate({resources: ['venues'], capabilities: ['venues.switch']}));

        renderPage();

        expect(screen.queryByRole('heading', {name: 'Team & Access'})).not.toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Venue'})).toBeInTheDocument();
    });

    test('given a role without venues READ or venues.switch, when the page renders, then Venue is hidden', () => {
        mockPermissionGate.mockReturnValue(createRoleGate({resources: ['staff']}));

        renderPage();

        expect(screen.queryByRole('heading', {name: 'Venue'})).not.toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Team & Access'})).toBeInTheDocument();
    });

    test('given a deny-all role, when the page renders, then only coming-soon entries survive', () => {
        mockPermissionGate.mockReturnValue(createDenyAllGate());

        renderPage();

        // The two routed cards are fail-closed away; the placeholders remain.
        expect(screen.queryByRole('link')).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'Venue'})).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', {name: 'Team & Access'})).not.toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Reservations'})).toBeInTheDocument();
        expect(screen.getByRole('heading', {name: 'Subscription & Billing'})).toBeInTheDocument();
        expect(screen.getByText('Your data is secure and encrypted')).toBeInTheDocument();
    });

    // ── Responsive grid ──

    test('given a narrow viewport, when the page renders, then the catalogue is a single column', () => {
        const {container} = renderPage();

        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(0);
        // 8 half-width slots + subscription strip + security card.
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(10);
    });

    test('given a 360px+ viewport, when the page renders, then the catalogue is two columns', () => {
        setMatchMedia(true);

        const {container} = renderPage();

        expect(container.querySelectorAll('.MuiGrid-grid-xs-6')).toHaveLength(8);
        // Subscription + security stay full-width regardless of twoCol.
        expect(container.querySelectorAll('.MuiGrid-grid-xs-12')).toHaveLength(2);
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

        expect(mockSetMobileSection).toHaveBeenCalledWith('overview');
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('bottom nav Events routes to the events page and closes the drawer', () => {
        setMatchMedia(true);

        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /^Events$/, hidden: true}));

        expect(mockSetMobileSection).toHaveBeenCalledWith('events');
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events');
    });

    test('bottom nav Reservations routes to the reservations page and closes the drawer', () => {
        setMatchMedia(true);

        renderPage();

        fireEvent.click(screen.getByRole('button', {name: /^Reservations$/, hidden: true}));

        expect(mockSetMobileSection).toHaveBeenCalledWith('reservations');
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