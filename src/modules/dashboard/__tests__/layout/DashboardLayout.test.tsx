import React, {lazy} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {Link, MemoryRouter, Route, Routes} from 'react-router-dom';

import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';

const activeVenue = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: activeVenue}));

// Mock NavigationDrawer to avoid its heavy dependency chain (Redux, Firebase, etc.)
vi.mock('@modules/dashboard/components/NavigationDrawer', () => ({
    default: function MockNavigationDrawer({open}: {open: boolean}) {
        return <div data-testid='mock-drawer'>Drawer (open: {String(open)})</div>;
    },
}));

function TestChild(): React.JSX.Element {
    const {toggleDrawer} = useDrawer();

    return (
        <div data-testid='test-child'>
            <button onClick={toggleDrawer}>Menu</button>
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

    test('resolves the active venue before the first menu open', () => {
        activeVenue.mockClear();
        renderDashboardLayout();
        expect(activeVenue).toHaveBeenCalled();
        expect(screen.queryByTestId('mock-drawer')).not.toBeInTheDocument();
    });

    test('opens the menu on demand and keeps it mounted while it closes', async () => {
        renderDashboardLayout();
        const toggle = screen.getByRole('button', {name: 'Menu'});

        expect(screen.queryByTestId('mock-drawer')).not.toBeInTheDocument();
        fireEvent.click(toggle);
        expect(await screen.findByTestId('mock-drawer')).toHaveTextContent('Drawer (open: true)');
        fireEvent.click(toggle);
        expect(screen.getByTestId('mock-drawer')).toHaveTextContent('Drawer (open: false)');
    });

    test('keeps the menu available while the next page is loading', async () => {
        renderDashboardLayout();
        fireEvent.click(screen.getByRole('button', {name: 'Menu'}));
        await screen.findByTestId('mock-drawer');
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
