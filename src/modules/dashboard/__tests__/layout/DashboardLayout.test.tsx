import React, {useState} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';
import {fireEvent, render, screen} from '@testing-library/react';
import {Link, MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {useHiddenBottomBar} from '@modules/dashboard/hooks/useHiddenBottomBar';
import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';
import {createPermissionGate} from '@/testing/permissionGate';
import {ThemeProvider} from '@utils/mui/ThemeProvider';
import {preloadable} from '@utils/preloadable';

const activeVenue = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useActiveVenue', () => ({useActiveVenue: activeVenue}));
vi.mock('@/hooks/permissions.hooks', () => ({usePermissionGate: () => createPermissionGate()}));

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
            <button onClick={toggleDrawer}>Open navigation</button>
            Test Content
            <Link to='/other'>Go to other</Link>
            <Link to='/slow'>Go to a slow page</Link>
        </div>
    );
}

function PageWithForm() {
    const [isFormOpen, setIsFormOpen] = useState(false);

    useHiddenBottomBar(isFormOpen);

    return <><button onClick={() => setIsFormOpen(!isFormOpen)}>Form</button><Link to='/other'>Leave</Link></>;
}

function Address() {
    return <output data-testid='address'>{useLocation().pathname}</output>;
}

const NeverLoads = preloadable(() => new Promise<never>(() => undefined), <LoadingSpinner />);

function renderDashboardLayout(path = '/dashboard', layout = <DashboardLayout />): void {
    render(
        <ThemeProvider>
            <MemoryRouter initialEntries={[path]} useTransitions={false}>
                <Routes>
                    <Route element={layout}>
                        <Route path='dashboard' element={<TestChild />} />
                        <Route path='other' element={<div data-testid='other-child'>Other Content</div>} />
                        <Route path='slow' element={<NeverLoads />} />
                        <Route path='form' element={<PageWithForm />} />
                        <Route path='*' element={<div>Some page</div>} />
                    </Route>
                </Routes>
                <Address />
            </MemoryRouter>
        </ThemeProvider>
    );
}

// The bar is there on every screen, and CSS shows it only on a phone.
const tab = (name: string) => screen.getByLabelText(name);
const litTab = () => document.querySelector('.MuiBottomNavigationAction-root.Mui-selected')?.getAttribute('aria-label') ?? null;

describe('DashboardLayout', () => {
    beforeEach(() => {
        vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    });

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
        const toggle = screen.getByText('Open navigation');

        expect(screen.queryByTestId('mock-drawer')).not.toBeInTheDocument();
        fireEvent.click(toggle);
        expect(await screen.findByTestId('mock-drawer')).toHaveTextContent('Drawer (open: true)');
        fireEvent.click(toggle);
        expect(screen.getByTestId('mock-drawer')).toHaveTextContent('Drawer (open: false)');
    });

    test('keeps the menu available while the next page is loading', async () => {
        renderDashboardLayout();
        fireEvent.click(screen.getByText('Open navigation'));
        await screen.findByTestId('mock-drawer');
        fireEvent.click(screen.getByText('Go to a slow page'));

        expect(screen.getByRole('progressbar', {name: 'Loading'})).toBeInTheDocument();
        expect(screen.queryByTestId('test-child')).not.toBeInTheDocument();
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

    describe('the bar at the bottom of a phone', () => {
        test.each([['/slow', 'Go to a slow page'], ['/other', 'Go to other']])('is the same one before and after the way to %s', (_path, link) => {
            renderDashboardLayout();
            const bar = tab('Menu');

            fireEvent.click(screen.getByText(link));
            expect(tab('Menu')).toBe(bar);
            expect(litTab()).toBeNull();
        });

        test.each([
            ['/dashboard', 'Overview'],
            ['/operations/events', 'Events'],
            ['/operations/events/e/floors/f', 'Events'],
            ['/operations/reservations/r/details', 'Reservations'],
            ['/operations/reservations/assign/r', 'Reservations'],
            ['/operations/reservations/floor/f', null],
            ['/operations/schedule', null],
            ['/floor-maps', null],
        ])('at %s lights up %s', (path, label) => {
            renderDashboardLayout(path);

            expect(litTab()).toBe(label);
        });

        test.each([['Overview', '/dashboard'], ['Events', '/operations/events'], ['Reservations', '/operations/reservations']])(
            'leads to %s, closes the menu and lights up at once', async (label, path) => {
                renderDashboardLayout('/other');
                fireEvent.click(tab('Menu'));
                expect(await screen.findByTestId('mock-drawer')).toHaveTextContent('Drawer (open: true)');
                expect(litTab()).toBe('Menu');

                fireEvent.click(tab(label));
                expect(screen.getByTestId('address')).toHaveTextContent(path);
                expect(screen.getByTestId('mock-drawer')).toHaveTextContent('Drawer (open: false)');
                expect(litTab()).toBe(label);
            }
        );

        test('stays on an open event form, so that nothing typed is lost', () => {
            renderDashboardLayout('/operations/events/e/edit');
            fireEvent.click(tab('Events'));
            expect(screen.getByTestId('address')).toHaveTextContent('/operations/events/e/edit');
        });

        test('leads from the floor of an event back to the events', () => {
            renderDashboardLayout('/operations/events/e/floors/f');
            fireEvent.click(tab('Events'));
            expect(screen.getByTestId('address').textContent).toBe('/operations/events');
        });

        test('makes room for a form that needs its place, and is back when the page closes', () => {
            renderDashboardLayout('/form');
            fireEvent.click(screen.getByText('Form'));
            expect(screen.queryByLabelText('Menu')).not.toBeInTheDocument();
            fireEvent.click(screen.getByText('Form'));
            expect(tab('Menu')).toBeInTheDocument();

            fireEvent.click(screen.getByText('Form'));
            fireEvent.click(screen.getByText('Leave'));
            expect(tab('Menu')).toBeInTheDocument();
        });

        test('leaves the place to a page with a bar of its own', () => {
            renderDashboardLayout('/other', <DashboardLayout hasOwnBottomBar />);

            expect(screen.queryByLabelText('Menu')).not.toBeInTheDocument();
        });
    });
});
