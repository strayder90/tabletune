import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';

import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';

// Mock NavigationDrawer to avoid its heavy dependency chain (Redux, Firebase, etc.)
vi.mock('@modules/dashboard/components/NavigationDrawer', () => ({
    default: function MockNavigationDrawer({open}: {open: boolean}) {
        return <div data-testid='mock-drawer'>Drawer (open: {String(open)})</div>;
    },
}));

function TestChild(): React.JSX.Element {
    return <div data-testid='test-child'>Test Content</div>;
}

describe('DashboardLayout', () => {
    function renderDashboardLayout(): void {
        render(
            <MemoryRouter initialEntries={['/dashboard']}>
                <Routes>
                    <Route element={<DashboardLayout />}>
                        <Route path='dashboard' element={<TestChild />} />
                    </Route>
                </Routes>
            </MemoryRouter>
        );
    }

    test('renders child content via Outlet', () => {
        renderDashboardLayout();

        expect(screen.getByTestId('test-child')).toBeInTheDocument();
        expect(screen.getByText('Test Content')).toBeInTheDocument();
    });

    test('renders NavigationDrawer', () => {
        renderDashboardLayout();

        expect(screen.getByTestId('mock-drawer')).toBeInTheDocument();
    });

    test('drawer starts closed', () => {
        renderDashboardLayout();

        const drawer = screen.getByTestId('mock-drawer');
        expect(drawer).toHaveTextContent('Drawer (open: false)');
    });
});
