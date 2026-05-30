import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {DashboardViewProvider, useDashboardView} from '@modules/dashboard/hooks/useDashboardView';

function TestComponent(): React.JSX.Element {
    const {mobileSection, setMobileSection} = useDashboardView();

    return (
        <div>
            <span data-testid='mobile-section'>{mobileSection}</span>
            <button data-testid='set-overview-btn' onClick={() => setMobileSection('overview')} type='button'>
                Overview
            </button>
            <button data-testid='set-events-btn' onClick={() => setMobileSection('events')} type='button'>
                Events
            </button>
            <button data-testid='set-menu-btn' onClick={() => setMobileSection('menu')} type='button'>
                Menu
            </button>
        </div>
    );
}

function renderWithProvider(ui: React.ReactElement): ReturnType<typeof render> {
    return render(<DashboardViewProvider>{ui}</DashboardViewProvider>);
}

describe('useDashboardView', () => {
    test('default state — mobileSection is "overview"', () => {
        renderWithProvider(<TestComponent />);

        const section = screen.getByTestId('mobile-section');
        expect(section).toHaveTextContent('overview');
    });

    test('setMobileSection("events") — changes mobileSection to events', () => {
        renderWithProvider(<TestComponent />);

        fireEvent.click(screen.getByTestId('set-events-btn'));

        const section = screen.getByTestId('mobile-section');
        expect(section).toHaveTextContent('events');
    });

    test('setMobileSection("menu") — changes mobileSection to menu', () => {
        renderWithProvider(<TestComponent />);

        fireEvent.click(screen.getByTestId('set-menu-btn'));

        const section = screen.getByTestId('mobile-section');
        expect(section).toHaveTextContent('menu');
    });

    test('setMobileSection("overview") — resets to overview after being changed', () => {
        renderWithProvider(<TestComponent />);

        fireEvent.click(screen.getByTestId('set-events-btn'));
        expect(screen.getByTestId('mobile-section')).toHaveTextContent('events');

        fireEvent.click(screen.getByTestId('set-overview-btn'));
        expect(screen.getByTestId('mobile-section')).toHaveTextContent('overview');
    });

    test('throws error outside provider — useDashboardView() without DashboardViewProvider throws', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(() => render(<TestComponent />)).toThrow(
            'useDashboardView must be used within a DashboardViewProvider'
        );
    });
});
