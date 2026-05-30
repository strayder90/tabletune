import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {DrawerContextProvider, useDrawer} from '@modules/dashboard/hooks/useDrawer';

function TestComponent(): React.JSX.Element {
    const {isDrawerOpen, openDrawer, closeDrawer, toggleDrawer} = useDrawer();

    return (
        <div>
            <span data-testid='drawer-status'>{isDrawerOpen ? 'true' : 'false'}</span>
            <button data-testid='open-btn' onClick={openDrawer} type='button'>
                Open
            </button>
            <button data-testid='close-btn' onClick={closeDrawer} type='button'>
                Close
            </button>
            <button data-testid='toggle-btn' onClick={toggleDrawer} type='button'>
                Toggle
            </button>
        </div>
    );
}

function renderWithProvider(ui: React.ReactElement): ReturnType<typeof render> {
    return render(<DrawerContextProvider>{ui}</DrawerContextProvider>);
}

describe('useDrawer', () => {
    test('default state — isDrawerOpen is false', () => {
        renderWithProvider(<TestComponent />);

        const status = screen.getByTestId('drawer-status');
        expect(status).toHaveTextContent('false');
    });

    test('openDrawer — sets isDrawerOpen to true', () => {
        renderWithProvider(<TestComponent />);

        fireEvent.click(screen.getByTestId('open-btn'));

        const status = screen.getByTestId('drawer-status');
        expect(status).toHaveTextContent('true');
    });

    test('closeDrawer — sets isDrawerOpen back to false after opening', () => {
        renderWithProvider(<TestComponent />);

        fireEvent.click(screen.getByTestId('open-btn'));
        expect(screen.getByTestId('drawer-status')).toHaveTextContent('true');

        fireEvent.click(screen.getByTestId('close-btn'));
        expect(screen.getByTestId('drawer-status')).toHaveTextContent('false');
    });

    test('toggleDrawer — toggles from false to true and back to false', () => {
        renderWithProvider(<TestComponent />);

        expect(screen.getByTestId('drawer-status')).toHaveTextContent('false');

        fireEvent.click(screen.getByTestId('toggle-btn'));
        expect(screen.getByTestId('drawer-status')).toHaveTextContent('true');

        fireEvent.click(screen.getByTestId('toggle-btn'));
        expect(screen.getByTestId('drawer-status')).toHaveTextContent('false');
    });

    test('throws error outside provider — useDrawer() without DrawerContextProvider throws', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(() => render(<TestComponent />)).toThrow(
            'useDrawer must be used within a DrawerContextProvider'
        );
    });
});
