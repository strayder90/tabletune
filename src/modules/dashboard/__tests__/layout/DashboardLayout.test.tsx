import React, {lazy} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {Link, MemoryRouter, Route, Routes} from 'react-router-dom';

import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';

// Mock NavigationDrawer to avoid its heavy dependency chain (Redux, Firebase, etc.)
vi.mock('@modules/dashboard/components/NavigationDrawer', () => ({
    default: function MockNavigationDrawer({open}: {open: boolean}) {
        return <div data-testid='mock-drawer'>Drawer (open: {String(open)})</div>;
    },
}));

function TestChild(): React.JSX.Element {
    return (
        <div data-testid='test-child'>
            Test Content
            <Link to='/other'>Go to other</Link>
            <Link to='/slow'>Go to a slow page</Link>
        </div>
    );
}

const NeverLoads = lazy(() => new Promise<never>(() => undefined));

describe('DashboardLayout', () => {
    beforeEach(() => {
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

    function renderDashboardLayout(): void {
        render(
            <MemoryRouter initialEntries={['/dashboard']} useTransitions={false}>
                <Routes>
                    <Route element={<DashboardLayout />}>
                        <Route path='dashboard' element={<TestChild />} />
                        <Route path='other' element={<div data-testid='other-child'>Other Content</div>} />
                        <Route path='slow' element={<NeverLoads />} />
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

    test('shows a loader in place of the old page, and keeps the menu, while the next page is still on its way', () => {
        renderDashboardLayout();
        fireEvent.click(screen.getByText('Go to a slow page'));

        expect(screen.getByRole('progressbar', {name: 'Loading'})).toBeInTheDocument();
        expect(screen.getByTestId('test-child')).not.toBeVisible();
        expect(screen.getByTestId('mock-drawer')).toBeInTheDocument();
    });

    test('resets document scroll to top on route change', () => {
        renderDashboardLayout();

        const scrollToMock = vi.mocked(window.scrollTo);
        scrollToMock.mockClear(); // discard the mount-time call

        fireEvent.click(screen.getByText('Go to other'));

        expect(screen.getByTestId('other-child')).toBeInTheDocument();
        expect(scrollToMock).toHaveBeenCalledTimes(1);
        expect(scrollToMock).toHaveBeenCalledWith(0, 0);
    });
});
