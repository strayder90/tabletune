import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';
import VenueSettings from '@modules/venueSettings/pages/VenueSettings';

// ── Mocks ──
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

function emotionCss(): string {
    return [...document.querySelectorAll('style[data-emotion]')]
        .map((tag) => tag.textContent ?? '')
        .join('\n');
}

// Emotion style tags accumulate across renders in the same test file, so all
// CSS assertions are scoped to the element's own generated class. Each
// occurrence of the class is captured with its surrounding rule text (media
// query prefixes included).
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

// Same pattern as Dashboard.test.tsx: observe the real provider's state to
// assert drawer-toggle behavior end-to-end (the toggle button drives the
// context's toggleDrawer through PageHeader's onToggleDrawer).
function DrawerStateObserver(): React.JSX.Element {
    const {isDrawerOpen} = useDrawer();

    return <div data-testid='drawer-state'>{String(isDrawerOpen)}</div>;
}

function renderPage() {
    return render(
        <MemoryRouter initialEntries={['/admin/venue']}>
            <ThemeProvider>
                <DrawerContextProvider>
                    <VenueSettings />
                    <DrawerStateObserver />
                </DrawerContextProvider>
            </ThemeProvider>
        </MemoryRouter>
    );
}

describe('VenueSettings', () => {
    test('renders the page with heading', () => {
        renderPage();

        expect(screen.getByRole('heading', {name: 'Venue Settings'})).toBeInTheDocument();
    });

    test('renders "coming soon" message', () => {
        renderPage();

        expect(screen.getByText('Venue settings and configuration will appear here.')).toBeInTheDocument();
    });

    test('renders back button that navigates to dashboard', () => {
        renderPage();

        const backButton = screen.getByRole('button', {name: 'Go back'});

        expect(backButton).toBeInTheDocument();

        fireEvent.click(backButton);
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('renders drawer toggle button', () => {
        renderPage();

        const openNavButton = screen.getByRole('button', {name: 'Open navigation'});

        expect(openNavButton).toBeInTheDocument();

        // Drawer starts closed; clicking the toggle invokes toggleDrawer (state flips)
        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');

        fireEvent.click(openNavButton);

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('true');

        // Second click toggles back closed
        fireEvent.click(screen.getByRole('button', {name: 'Open navigation'}));

        expect(screen.getByTestId('drawer-state')).toHaveTextContent('false');
    });

    test('applies the dark gradient background on the PageShell', () => {
        const {container} = renderPage();

        const shell = container.firstChild as HTMLElement;

        expect(shell).toBeInTheDocument();
        expect(getComputedStyle(shell).backgroundImage).toContain('linear-gradient(180deg, #151A25');
    });

    test('scroll area omits the mobile nav bottom reserve (withNavReserve false)', () => {
        const {container} = renderPage();

        // PageHeader also renders a Container — locate the scroll area's own
        // container by walking to its overflow-y:auto Box parent.
        const containers = Array.from(container.querySelectorAll('.MuiContainer-root'));
        const scrollAreaContainer = containers.find((c) => {
            const parent = c.parentElement;

            return parent !== null && getComputedStyle(parent).overflowY === 'auto';
        });

        expect(scrollAreaContainer).toBeDefined();

        const scrollBox = (scrollAreaContainer as HTMLElement).parentElement as HTMLElement;

        expect(scrollBox).not.toBeNull();
        expect(getComputedStyle(scrollBox).paddingBottom).toBe('0px');

        // Scoped to this box's own class: no nav-lift pair, no NaN.
        const css = classScopedCss(scrollBox);

        expect(css).not.toContain('padding-bottom:80px');
        expect(css).not.toContain('padding-bottom:max(80px');
        expect(css).not.toContain('NaNpx');
    });
});
