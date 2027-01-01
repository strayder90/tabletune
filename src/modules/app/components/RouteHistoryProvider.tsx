import React, {createContext, useCallback, useContext, useLayoutEffect, useRef} from 'react';
import {matchPath, useLocation, useNavigate, useNavigationType} from 'react-router-dom';
import type {Location} from 'react-router-dom';

// Only routes rendered as dialogs over a list or floor belong here. Full-page
// editors and other standalone pages remain normal history destinations.
const DIALOG_PATHS = [
    '/operations/events/add', '/operations/events/:eventId/edit',
    '/operations/events/:eventId/floors/:floorId/tables/:tableId/add',
    '/operations/events/:eventId/floors/:floorId/tables/:tableId/details',
    '/operations/events/:eventId/floors/:floorId/tables/:tableId/edit',
    '/operations/reservations/add', '/operations/reservations/:reservationId/edit',
    '/operations/reservations/:reservationId/details',
    '/operations/reservations/floor/:floorId/tables/:tableId/add',
    '/operations/reservations/floor/:floorId/tables/:tableId/details',
    '/operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit',
    '/admin/staff/add', '/admin/staff/:staffId/edit', '/admin/staff/:staffId/details',
    '/admin/roles/add', '/admin/roles/:roleId/edit', '/venues/add', '/venues/:venueId/edit',
    '/floor-maps/add', '/floor-maps/:floorMapId/edit',
    '/administration/overview/payments', '/administration/overview/customers/:customerId/details',
    '/administration/requests/:requestId/approve', '/administration/requests/:organizationId/plan',
    '/administration/customers/:customerId/details', '/administration/support/:messageId/details', '/support/message',
];

function isDialog(pathname: string): boolean {
    return DIALOG_PATHS.some((path) => Boolean(matchPath({path, end: true}, pathname)));
}

interface RouteHistory {
    entries: Map<number, Location>;
    previousPage: (current: number, pathname: string) => number | undefined;
    previousPath: (current: number, pathname: string) => number | undefined;
}

function previousEntry(entries: Map<number, Location>, current: number, matches: (location: Location) => boolean): number | undefined {
    for (let index = current - 1; entries.has(index); index--) {
        if (matches(entries.get(index)!)) return index;
    }

    return undefined;
}

const HistoryContext = createContext<RouteHistory | null>(null);

export function RouteHistoryProvider({children}: {children: React.ReactNode}) {
    const location = useLocation();
    const navigationType = useNavigationType();
    const entries = useRef(new Map<number, Location>());

    useLayoutEffect(() => {
        const index = window.history.state?.idx;

        if (typeof index !== 'number') return;

        if (navigationType === 'PUSH') {
            for (const key of entries.current.keys()) {
                if (key >= index) entries.current.delete(key);
            }
        }
        entries.current.set(index, location);
    }, [location, navigationType]);

    const history: RouteHistory = {
        entries: entries.current,
        previousPage: (current, pathname) => previousEntry(entries.current, current,
            (entry) => entry.pathname !== pathname && !isDialog(entry.pathname)),
        previousPath: (current, pathname) => {
            for (let index = current - 1; entries.current.has(index); index--) {
                const entry = entries.current.get(index)!;

                if (entry.pathname === pathname) return index;

                if (!isDialog(entry.pathname)) break;
            }

            return undefined;
        },
    };

    return <HistoryContext.Provider value={history}>{children}</HistoryContext.Provider>;
}

export function useRouteHistory(): RouteHistory | null {
    return useContext(HistoryContext);
}

/** The page that was open before this one, however many dialogs were in between. Null after a reload. */
export function usePageBefore(pathname: string): string | null {
    const history = useRouteHistory();
    const index = window.history.state?.idx;
    const previous = typeof index === 'number' ? history?.previousPage(index, pathname) : undefined;

    return (previous !== undefined && history?.entries.get(previous)?.pathname) || null;
}

/** `state` is for a fallback that replaces the dialog. The page behind the dialog still has its own. */
export function useCloseRouteDialog(fallback: string, replaceWhenUnknown: boolean = false, state?: unknown) {
    const navigate = useNavigate();
    const history = useRouteHistory();

    return useCallback(() => {
        const index = window.history.state?.idx;
        const pathname = fallback.split(/[?#]/)[0];
        const previous = typeof index === 'number' ? history?.previousPath(index, pathname) : undefined;

        if (previous !== undefined) navigate(previous - index);
        else if (history || replaceWhenUnknown) navigate(fallback, {replace: true, state});
        else navigate(fallback);
    }, [fallback, history, navigate, replaceWhenUnknown, state]);
}
