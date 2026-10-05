import React from 'react';
import {afterEach, describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';

import {QueryProvider} from '@utils/react-query/QueryProvider';

// Replace the real devtools panel (heavy, spawns eagerEffects) with a marker:
// presence/absence of the floating icon is asserted via data-testid.
vi.mock('@tanstack/react-query-devtools', () => ({
    ReactQueryDevtools: () => <div data-testid='devtools' />,
}));

/**
 * Overrides window.matchMedia for the current test.
 * The setup.ts default only matches `(min-width:0px)` (mobile), so desktop
 * viewports must opt in by additionally matching `(min-width:600px)`.
 */
function mockMatchMedia(matchesDesktop: boolean): void {
    vi.stubGlobal(
        'matchMedia',
        (query: string): MediaQueryList => ({
            matches: query === '(min-width:0px)' || (matchesDesktop && query === '(min-width:600px)'),
            media: query,
            onchange: null,
            addListener: () => {},
            removeListener: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
            dispatchEvent: () => false,
        })
    );
}

describe('QueryProvider', () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    test('renders children wrapped in QueryClientProvider', () => {
        render(
            <QueryProvider>
                <div data-testid='child'>Hello World</div>
            </QueryProvider>
        );

        expect(screen.getByTestId('child')).toBeDefined();
        expect(screen.getByText('Hello World')).toBeDefined();
    });

    test('renders nested content', () => {
        render(
            <QueryProvider>
                <span>Nested Content</span>
            </QueryProvider>
        );

        expect(screen.getByText('Nested Content')).toBeDefined();
    });

    test('given a mobile viewport in a dev build, when rendered, then devtools stay hidden and children render', () => {
        // GIVEN the default test environment: matchMedia matches only (min-width:0px)
        // and import.meta.env.DEV is truthy
        render(
            <QueryProvider>
                <span>Mobile Content</span>
            </QueryProvider>
        );

        // THEN the devtools icon is hidden on mobile
        expect(screen.queryByTestId('devtools')).not.toBeInTheDocument();
        // AND children still render
        expect(screen.getByText('Mobile Content')).toBeInTheDocument();
    });

    test('given a desktop viewport in a dev build, when rendered, then devtools render alongside children', () => {
        // GIVEN a non-mobile viewport (>= 600px) and a dev build
        mockMatchMedia(true);

        // WHEN the provider renders
        render(
            <QueryProvider>
                <span>Desktop Content</span>
            </QueryProvider>
        );

        // THEN the devtools icon is visible on desktop
        expect(screen.getByTestId('devtools')).toBeInTheDocument();
        // AND children still render
        expect(screen.getByText('Desktop Content')).toBeInTheDocument();
    });

    // The dev-only gate is stripped from production builds, so the concealment
    // path must be asserted explicitly or it ships untested.
    test('given a desktop viewport in a production build, when rendered, then devtools stay hidden and children render', () => {
        // GIVEN a non-mobile viewport but a production build (DEV is false)
        mockMatchMedia(true);
        vi.stubEnv('DEV', false);

        // WHEN the provider renders
        render(
            <QueryProvider>
                <span>Prod Content</span>
            </QueryProvider>
        );

        // THEN devtools never mount, even on desktop
        expect(screen.queryByTestId('devtools')).not.toBeInTheDocument();
        // AND children still render
        expect(screen.getByText('Prod Content')).toBeInTheDocument();
    });
});