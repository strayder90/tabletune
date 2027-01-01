import {QueryClientProvider} from '@tanstack/react-query';
import type {QueryClient} from '@tanstack/react-query';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {act, cleanup, render, screen} from '@testing-library/react';
import {useEffect} from 'react';
import {Provider} from 'react-redux';
import {MemoryRouter, useLocation, useNavigate, useRoutes} from 'react-router-dom';
import type {Location, NavigateFunction} from 'react-router-dom';
import {onTestFinished} from 'vitest';

import {closeLiveQueries} from '@/hooks/liveQuery';
import {createTestQueryClient} from '@/hooks/__tests__/testUtils';
import {openEveryDay} from '@/testing/eventTimes';
import type {FakeFirestore} from '@/testing/fakeFirestore';
import type {UserRole} from '@/types/firestore';
import {RouteHistoryProvider} from '@modules/app/components/RouteHistoryProvider';
import {startSession} from '@modules/authorization/services/startSession';
import {RoutesConfig} from '@modules/routes';
import {login, setAuthInitialized} from '@redux/authentication/AuthenticationSlice';
import {createAppStore} from '@redux/store';
import {selectVenue} from '@redux/venue/VenueSlice';
import {ThemeProvider} from '@utils/mui';

/** Enough for the code of a page on a busy computer. */
const LOOK_MS = 2;
const MOST_LOOKS = 4_000;

export interface OpenApp {
    client: QueryClient;
    store: ReturnType<typeof createAppStore>;
    /** Where the app is now, with its dialogs. */
    location: () => Location;
    go: (path: string) => Promise<void>;
    /** Waits until nothing is loading any more, neither data nor code. */
    settle: () => Promise<void>;
    /** Happens by itself after each test. Only a test that opens the app twice calls it. */
    close: () => Promise<void>;
}

interface OpenAppOptions {
    /** Who is signed in already. */
    as?: string | null;
    /** The venue of the last visit. */
    venue?: string;
    /** Starts the session like the real app, so that Firebase decides who is signed in. Needs `createAuthStandIn`. */
    withSession?: boolean;
}

/** An organization with two venues. The first has a floor map with two tables, and is open all day for guests from day to day. */
export function seedOrganization(db: FakeFirestore): void {
    const {save} = db.colleague;
    const venue = {organizationId: 'org', type: 'restaurant', ownerId: 'olga', active: true, dayToDayBusiness: true, timeZone: 'UTC', address: 'Quay 1', serviceHours: openEveryDay('08:00', '23:00')};

    save('organizations/org', {name: 'Group', slug: 'group', status: 'active', ownerId: 'olga', plan: 'enterprise'});
    save('venues/bar', {...venue, name: 'Harbour Bar'});
    save('venues/club', {...venue, name: 'Night Club'});
    save('floorMaps/hall', {organizationId: 'org', venueId: 'bar', name: 'Hall', activeMap: true, canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#333333'});

    for (const [index, id] of ['t1', 't2'].entries()) {
        save(`tables/${id}`, {venueId: 'bar', floorMapId: 'hall', label: id.toUpperCase(), capacity: 4, shape: 'square', positionX: 100 + 200 * index, positionY: 100,
            width: 100, height: 100});
    }
    savePerson(db, 'olga', 'venue_owner');
}

/** Somebody of the organization. Everybody but the owner gets what their role allows from `permissions` and `capabilities`. */
export function savePerson(db: FakeFirestore, id: string, role: UserRole, rights: {permissions?: object; capabilities?: object} = {}): void {
    const name = id[0]!.toUpperCase() + id.slice(1);

    if (role !== 'venue_owner' && role !== 'super_admin') {
        db.colleague.save(`roles/of-${id}`, {organizationId: 'org', name: `Role of ${name}`, description: '', permissions: {}, capabilities: {}, ...rights});
    }
    db.colleague.save(`users/${id}`, {
        uid: id, organizationId: 'org', firstName: name, lastName: 'Member', email: `${id}@example.com`, phoneNumber: null, role, roleId: `of-${id}`, venueIds: ['bar', 'club'],
        isActive: true,
    });
}

/**
 * Opens the whole app at an address: its routes, guards, pages, hooks and services. Only the database behind it is a double.
 * It closes after the test, also after one that ran out of time: an app that goes on would hold up every test behind it.
 */
export async function openApp(path: string, {as = 'olga', venue = 'bar', withSession = false}: OpenAppOptions = {}): Promise<OpenApp> {
    const client = createTestQueryClient();
    const store = createAppStore();
    let location!: Location;
    let navigate!: NavigateFunction;
    let isClosed = false;
    let look: Promise<unknown> = Promise.resolve();

    if (!withSession) {
        if (as) store.dispatch(login({uid: as, email: `${as}@example.com`, name: as}));

        store.dispatch(setAuthInitialized(true));
    }

    store.dispatch(selectVenue(venue));
    const endSession = withSession ? startSession(store, client) : undefined;

    function App() {
        const [here, go] = [useLocation(), useNavigate()];

        useEffect(() => {
            location = here;
            navigate = go;
        }, [here, go]);

        return useRoutes(RoutesConfig);
    }

    await act(async () => {
        render(
            <Provider store={store}>
                <QueryClientProvider client={client}>
                    <ThemeProvider>
                        <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <MemoryRouter initialEntries={[path]}><RouteHistoryProvider><App /></RouteHistoryProvider></MemoryRouter>
                        </LocalizationProvider>
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        );
    });

    // A bar with a value shows how full a room is. Only one without says that the page is waiting.
    const isWaiting = () => screen.queryAllByRole('progressbar', {hidden: true}).some((bar) => !bar.hasAttribute('aria-valuenow'));
    const isLoading = () => Boolean(client.isFetching() || client.isMutating() || isWaiting());

    /** Each look lets React finish what arrived since the last one. Two quiet ones in a row mean that nothing else comes. */
    async function settle() {
        for (let looks = 0, quiet = 0; quiet < 2; looks += 1) {
            if (looks > MOST_LOOKS) throw new Error(`${location.pathname} is still loading: ${client.isFetching()} reads, ${client.isMutating()} saves.`);

            look = Promise.resolve(act(() => new Promise((resolve) => { setTimeout(resolve, LOOK_MS); })));
            await look;

            if (isClosed) return;
            quiet = isLoading() ? 0 : quiet + 1;
        }
    }

    async function close() {
        if (isClosed) return;
        isClosed = true;
        await look;
        endSession?.();
        closeLiveQueries(client);
        cleanup();
    }

    onTestFinished(close);

    await settle();

    return {
        client, store, settle, location: () => location,
        go: async (to) => {
            await act(async () => { await navigate(to); });
            await settle();
        },
        close,
    };
}
