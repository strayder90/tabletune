import type {ComponentType, ReactElement} from 'react';
import type {RouteObject} from 'react-router-dom';
import {matchRoutes, Navigate} from 'react-router-dom';

import PageLoader from '@modules/app/components/PageLoader';
import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import NavigationDrawer from '@modules/dashboard/components/lazyNavigationDrawer';
import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';
import AdministrationGuard from '@modules/authorization/components/AdministrationGuard';
import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';
import DashboardGuard from '@modules/authorization/components/DashboardGuard';
import OnboardingGuard from '@modules/authorization/components/OnboardingGuard';
import OrganizationLockGuard from '@modules/authorization/components/OrganizationLockGuard';
import PermissionGuard from '@modules/authorization/components/PermissionGuard';
import ReservationScheduleGuard from '@modules/authorization/components/ReservationScheduleGuard';
import EventVisibilityGuard from '@modules/authorization/components/EventVisibilityGuard';
import ReservationActionGuard from '@modules/authorization/components/ReservationActionGuard';
import ReservationVisibilityGuard from '@modules/authorization/components/ReservationVisibilityGuard';
import {LoginForm} from '@modules/authorization/components/lazyLoginForm';
import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import {readSignInHint} from '@redux/authentication/signInHint';
import {whenIdle} from '@utils/idle';
import {preloadable} from '@utils/preloadable';
import {PermissionAction} from '@/utils/permission';

/** Each page is a file of its own, so signing in doesn't wait for the whole app. */
function page<Props extends object>(load: () => Promise<{default: ComponentType<Props>}>) {
    return preloadable(load, <PageLoader />);
}

const AccountSettingsPage = page(() => import('@modules/settings/pages/AccountSettingsPage'));
const WelcomePage = page(() => import('@modules/authorization/pages/WelcomePage'));
const AuthActionPage = page(() => import('@modules/authorization/pages/AuthActionPage'));
const AdministrationPage = page(() => import('@modules/administration/pages/AdministrationPage'));
const AnalyticsPage = page(() => import('@modules/analytics/pages/AnalyticsPage'));
const AssignTablePage = page(() => import('@modules/reservations/pages/AssignTablePage'));
const BillingPage = page(() => import('@modules/settings/pages/BillingPage'));
const Dashboard = page(() => import('@modules/dashboard/pages/Dashboard'));
const EventAllTablesPage = page(() => import('@modules/tables/pages/EventAllTablesPage'));
const EventFloorPage = page(() => import('@modules/floorEditor/pages/EventFloorPage'));
const EventsPage = page(() => import('@modules/events/pages/EventsPage'));
const FloorMapsPage = page(() => import('@modules/floors/pages/FloorMapsPage'));
const GeneralSettingsPage = page(() => import('@modules/settings/pages/GeneralSettingsPage'));
const OrganizationLockedPage = page(() => import('@modules/settings/pages/OrganizationLockedPage'));
const PermissionsPage = page(() => import('@modules/permissions/pages/PermissionsPage'));
const ReservationFloorPlanPage = page(() => import('@modules/reservations/pages/ReservationFloorPlanPage'));
const ReservationsPage = page(() => import('@modules/reservations/pages/ReservationsPage'));
const RestaurantFloorPage = page(() => import('@modules/reservations/schedule/pages/RestaurantFloorPage'));
const RestaurantSchedulePage = page(() => import('@modules/reservations/schedule/pages/RestaurantSchedulePage'));
const SecuritySettingsPage = page(() => import('@modules/settings/pages/SecuritySettingsPage'));
const SettingsPage = page(() => import('@modules/settings/pages/SettingsPage'));
const StaffPage = page(() => import('@modules/staff/pages/StaffPage'));
const SupportPage = page(() => import('@modules/settings/pages/SupportPage'));
const TablesPage = page(() => import('@modules/tables/pages/TablesPage'));
const VenueFloorEditorPage = page(() => import('@modules/floorEditor/pages/VenueFloorEditorPage'));
const VenuesOnboardingPage = page(() => import('@modules/venues/pages/VenuesOnboardingPage'));
const VenuesPage = page(() => import('@modules/venues/pages/VenuesPage'));

/** The page at an address. Nothing for an address that only leads on to another one. */
function findPage(path: string): Partial<Pick<typeof Dashboard, 'preload'>> | undefined {
    const element = matchRoutes(RoutesConfig, path)?.at(-1)?.route.element as ReactElement | undefined;

    return element?.type as Partial<Pick<typeof Dashboard, 'preload'>> | undefined;
}

/** Fetches the code of the first page while Firebase restores the session, so the two waits run side by side. */
export async function preloadEntryPage(path: string): Promise<void> {
    try {
        if (path === '/welcome') return await WelcomePage.preload();

        if (path === '/auth/action') return await AuthActionPage.preload();

        // A guest gets the login form at every address.
        const isGuest = !readSignInHint();

        if (isGuest) await LoginForm.preload();

        // Whoever logs in goes to the dashboard, so its code comes in while they type. Opened from the home screen, the app starts at "/",
        // and somebody who is signed in only passes that on the way there.
        await (isGuest || path === '/' ? Dashboard : findPage(path))?.preload?.();
    } catch {
        // The page asks for its code again when it opens, and shows what went wrong.
    }
}

/** In the order in which people need them. Pages that few people open, or only once, load when they do. */
const OTHER_PAGES = [
    NavigationDrawer, Dashboard, ReservationsPage, EventsPage, RestaurantSchedulePage, RestaurantFloorPage, TablesPage, FloorMapsPage,
    EventFloorPage, EventAllTablesPage, AssignTablePage, ReservationFloorPlanPage, SettingsPage, StaffPage, PermissionsPage,
    AccountSettingsPage, SecuritySettingsPage, GeneralSettingsPage, BillingPage, SupportPage, VenuesPage, AnalyticsPage,
];

/** Fetches the code of the pages somebody may open next, so that a tap leads to them without a loader. */
export async function preloadOtherPages(signal?: AbortSignal): Promise<void> {
    const connection = (navigator as Navigator & {connection?: {saveData?: boolean; effectiveType?: string}}).connection;

    try {
        for (const page of OTHER_PAGES) {
            // One at a time and only between other work, or a slower phone would stutter.
            await whenIdle();

            if (signal?.aborted || connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '')) return;
            await page.preload();
        }
    } catch {
        // Without a connection the rest would fail too. A page asks for its code again when it opens.
    }
}

const {READ, CREATE, UPDATE} = PermissionAction;

/**
 * Route tree.
 *
 * Guard nesting is deliberate and must stay in this order:
 * `AuthorizationGuard` (is anybody signed in) → `OrganizationLockGuard` (is the
 * trial over, or the organization paused) → `OnboardingGuard` /
 * `DashboardGuard` (does this account belong on this side of the app) →
 * `PermissionGuard` (is this account allowed to do this).
 *
 * `PermissionGuard` deliberately has NO `redirectTo` anywhere in the tree: every
 * candidate bounce target is itself gated, so a redirect would loop. Instead
 * a denied route renders the inline "No access" state, which the operator can
 * escape with "Go to dashboard" / the drawer.
 */
export const RoutesConfig: RouteObject[] = [
    {path: '/welcome', element: <WelcomePage/>},
    {path: '/auth/action', element: <AuthActionPage/>},
    {
        path: '/',
        element: <AuthorizationLayout/>,
        children: [

            {
                index: true,
                element: <AuthorizationPage/>,
            },
        ],
    },
    {
        element: <AuthorizationGuard redirectTo='/'/>,
        children: [
            {
                element: <OrganizationLockGuard ownerPage={<OrganizationLockedPage />}/>,
                children: [
                    {
                        // /venues is protected: reachable only when onboarding is fully
                        // complete (or force-completed via Go to Venues). Direct URL
                        // access with incomplete onboarding bounces to /onboarding.
                        element: <OnboardingGuard />,
                        children: [
                            {
                                // /venues is a single-audience route: it requires the
                                // `venues` READ bit. The venue-switch capability was
                                // retired (2026-12-12) — active-venue switching is a
                                // client-side selection on this page and needs no
                                // capability flag. Nested create/edit guards below
                                // re-assert the finer bits so a reader is never handed
                                // a write it lacks.
                                //
                                // READ is APP-LEVEL only and not a data boundary: the
                                // rules gate venues WRITES (`can('venues', n)`, and
                                // update/delete additionally require
                                // `resource.data.ownerId == request.auth.uid`), while
                                // `get`/`list` are org-scoped and never mask-gated.
                                element: (
                                    <PermissionGuard resource='venues' action={READ} />
                                ),
                                children: [
                                    {
                                        path: 'venues',
                                        element: <VenuesPage />,
                                    },
                                    {
                                        element: <PermissionGuard resource='venues' action={CREATE}/>,
                                        children: [
                                            {
                                                path: 'venues/add',
                                                element: <VenuesPage />,
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='venues' action={UPDATE}/>,
                                        children: [
                                            {
                                                path: 'venues/:venueId/edit',
                                                element: <VenuesPage />,
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                    {
                        // Outside DashboardGuard: the admin of TableTune has no venue.
                        element: <AdministrationGuard />,
                        children: [
                            {
                                element: <DashboardLayout hasOwnBottomBar />,
                                children: [
                                    {path: 'administration', element: <Navigate to='/administration/overview' replace />},
                                    {path: 'administration/overview', element: <AdministrationPage tab='overview' />},
                                    {path: 'administration/overview/payments', element: <AdministrationPage tab='overview' />},
                                    {path: 'administration/overview/customers/:customerId/details', element: <AdministrationPage tab='overview' />},
                                    {path: 'administration/requests', element: <AdministrationPage tab='requests' />},
                                    {path: 'administration/requests/:requestId/approve', element: <AdministrationPage tab='requests' />},
                                    {path: 'administration/requests/:organizationId/plan', element: <AdministrationPage tab='requests' />},
                                    {path: 'administration/customers', element: <AdministrationPage tab='customers' />},
                                    {path: 'administration/customers/:customerId/details', element: <AdministrationPage tab='customers' />},
                                    {path: 'administration/support', element: <AdministrationPage tab='support' />},
                                    {path: 'administration/support/:messageId/details', element: <AdministrationPage tab='support' />},
                                ],
                            },
                        ],
                    },
                    {
                        // Onboarding is the entry ladder every account must climb, so it
                        // stays ungated — gating it would deadlock a partially onboarded
                        // owner.
                        path: 'onboarding',
                        element: <VenuesOnboardingPage />,
                    },
                    {
                        // Floor maps live OUTSIDE DashboardGuard (a first-time owner with
                        // no active venue still needs to build their first floor).
                        element: <PermissionGuard resource='floors' action={READ}/>,
                        children: [
                            {
                                element: <DashboardLayout />,
                                children: [
                                    {
                                        path: 'floor-maps',
                                        element: <FloorMapsPage />,
                                    },
                                    {
                                        element: <PermissionGuard resource='floors' action={CREATE}/>,
                                        children: [
                                            {
                                                path: 'floor-maps/add',
                                                element: <FloorMapsPage />,
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='floors' action={UPDATE}/>,
                                        children: [
                                            {
                                                path: 'floor-maps/:floorMapId/edit',
                                                element: <FloorMapsPage />,
                                            },
                                        ],
                                    },
                                ],
                            },
                            {
                                // The editor needs the whole screen, so it has neither the menu nor the bar.
                                element: <PermissionGuard resource='floors' action={UPDATE}/>,
                                children: [
                                    {
                                        path: 'floor-maps/floors/:floorMapId/edit',
                                        element: <VenueFloorEditorPage />,
                                    },
                                ],
                            },
                        ],
                    },
                    {
                        element: <DashboardGuard />,
                        children: [
                            {
                                element: <DashboardLayout />,
                                children: [
                                    {
                                        element: <PermissionGuard capability='dashboard.view'/>,
                                        children: [
                                            {path: 'dashboard', element: <Dashboard />},
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard capability='analytics.view'/>,
                                        children: [
                                            {path: 'analytics', element: <AnalyticsPage />},
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='events' action={READ}/>,
                                        children: [
                                            {
                                                // The index redirect lives INSIDE the events gate so a
                                                // user without events READ lands on the no-access state
                                                // instead of being bounced to a page they cannot open.
                                                index: true,
                                                element: <Navigate to='/operations/events' replace />,
                                            },
                                            {
                                                path: 'operations/events',
                                                element: <EventsPage />,
                                            },
                                            {
                                                element: <EventVisibilityGuard />,
                                                children: [
                                                    {path: 'operations/events/:eventId/floors/:floorId', element: <EventFloorPage />},
                                                    {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/add', element: <EventFloorPage />},
                                                    {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/details', element: <EventFloorPage />},
                                                    {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/edit', element: <EventFloorPage />},
                                                ],
                                            },
                                            {
                                                element: <PermissionGuard resource='events' action={CREATE}/>,
                                                children: [
                                                    {
                                                        path: 'operations/events/add',
                                                        element: <EventsPage />,
                                                    },
                                                ],
                                            },
                                            {
                                                element: <PermissionGuard resource='events' action={UPDATE}/>,
                                                children: [
                                                    {
                                                        element: <EventVisibilityGuard />,
                                                        children: [
                                                            {
                                                                path: 'operations/events/:eventId/edit',
                                                                element: <EventsPage />,
                                                            },
                                                        ],
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='tables' action={READ}/>,
                                        children: [
                                            {path: 'operations/tables', element: <TablesPage />},
                                            {
                                                element: <EventVisibilityGuard />,
                                                children: [
                                                    {path: 'operations/tables/events/:eventId/manage', element: <EventAllTablesPage />},
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='schedule' action={READ}/>,
                                        children: [
                                            {
                                                element: <ReservationScheduleGuard />,
                                                children: [
                                                    {path: 'operations/schedule', element: <RestaurantSchedulePage />},
                                                    // Old address, kept so saved links still open.
                                                    {path: 'operations/reservations/schedule', element: <Navigate to='/operations/schedule' replace />},
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        // The Reservations page and the Scheduler both lead to the restaurant floor.
                                        element: <PermissionGuard any={[{resource: 'reservations', action: READ}, {resource: 'schedule', action: READ}]}/>,
                                        children: [
                                            {
                                                element: <ReservationScheduleGuard />,
                                                children: [
                                                    {path: 'operations/reservations/floor', element: <RestaurantFloorPage />},
                                                    {path: 'operations/reservations/floor/:floorId', element: <RestaurantFloorPage />},
                                                    {path: 'operations/reservations/floor/:floorId/tables/:tableId/add', element: <RestaurantFloorPage />},
                                                    {path: 'operations/reservations/floor/:floorId/tables/:tableId/details', element: <RestaurantFloorPage />},
                                                    {path: 'operations/reservations/floor/:floorId/tables/:tableId/reservations/:reservationId/edit', element: <RestaurantFloorPage />},
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        // Scheduler CREATE includes giving a waiting reservation its table.
                                        element: (
                                            <PermissionGuard any={[
                                                {resource: 'reservations', action: UPDATE},
                                                {resource: 'schedule', action: CREATE},
                                                {resource: 'schedule', action: UPDATE},
                                            ]}/>
                                        ),
                                        children: [
                                            {
                                                element: <ReservationVisibilityGuard />,
                                                children: [
                                                    {path: 'operations/reservations/assign/:reservationId', element: <AssignTablePage />},
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='reservations' action={READ}/>,
                                        children: [
                                            // The same guards around all four addresses keep `ReservationsPage` at one
                                            // element position, so React preserves its instance (and local filter/search/
                                            // page state) while a dialog opens and closes. The visibility guard is
                                            // non-blocking while it resolves.
                                            {
                                                element: <ReservationActionGuard />,
                                                children: [
                                                    {
                                                        element: <ReservationVisibilityGuard />,
                                                        children: [
                                                            {path: 'operations/reservations', element: <ReservationsPage />},
                                                            {path: 'operations/reservations/:reservationId/details', element: <ReservationsPage />},
                                                            {path: 'operations/reservations/add', element: <ReservationsPage />},
                                                            {path: 'operations/reservations/:reservationId/edit', element: <ReservationsPage />},
                                                        ],
                                                    },
                                                ],
                                            },
                                            {
                                                element: <PermissionGuard resource='reservations' action={UPDATE}/>,
                                                children: [
                                                    {
                                                        element: <EventVisibilityGuard />,
                                                        children: [
                                                            {
                                                                path: 'operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit',
                                                                element: <ReservationFloorPlanPage />,
                                                            },
                                                        ],
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='staff' action={READ}/>,
                                        children: [
                                            {path: 'admin/staff', element: <StaffPage />},
                                            {path: 'admin/staff/add', element: <StaffPage />},
                                            {path: 'admin/staff/:staffId/edit', element: <StaffPage />},
                                            {path: 'admin/staff/:staffId/details', element: <StaffPage />},
                                        ],
                                    },
                                    {
                                        // `roles.manage` alone is not enough here: the
                                        // rules authorize role-document writes by ENUM
                                        // (`roleIn(['venue_owner','manager'])`), so a
                                        // staff/hostess level holding the capability in
                                        // its custom role doc would be shown a page
                                        // whose every write the rules refuse. The
                                        // allow-list keeps the app at least as strict
                                        // as the rules; bypass levels always pass.
                                        element: <PermissionGuard capability='roles.manage' roles={['manager']}/>,
                                        children: [
                                            {path: 'admin/roles', element: <PermissionsPage />},
                                            {path: 'admin/roles/add', element: <PermissionsPage />},
                                            {path: 'admin/roles/:roleId/edit', element: <PermissionsPage />},
                                        ],
                                    },
                                    {
                                        // Settings hub is deliberately UNGATED: every operator who can open the dashboard
                                        // (incl. hostess/staff) can open Settings and browse its catalogue. There is no data
                                        // or action on the hub itself to protect — per-card destinations are gated on the
                                        // page (fail-closed via usePermissionGate), so a route-level PermissionGuard would
                                        // only need to express "everyone", which degenerates to this.
                                        path: 'admin/settings',
                                        element: <SettingsPage />,
                                    },
                                    {
                                        // Self-service sub-routes — siblings of the hub inside
                                        // DashboardGuard → DashboardLayout and deliberately UNGATED:
                                        // every operator may manage their OWN account. There is no
                                        // permission bit to check, so the failure mode is handled on the
                                        // page instead: a denied/missing profile read settles into the
                                        // page's retryable ErrorState rather than a redirect loop.
                                        path: 'admin/settings/account',
                                        element: <AccountSettingsPage />,
                                    },
                                    {
                                        path: 'admin/settings/security',
                                        element: <SecuritySettingsPage />,
                                    },
                                    {
                                        path: 'admin/settings/general',
                                        element: <GeneralSettingsPage />,
                                    },
                                    {
                                        // For the one who pays, not for a second owner.
                                        element: <PermissionGuard mainOwnerOnly/>,
                                        children: [{path: 'pricing', element: <BillingPage />}],
                                    },
                                    // Where Pricing was before, for saved links.
                                    {path: 'admin/settings/pricing', element: <Navigate to='/pricing' replace />},
                                    {path: 'admin/settings/billing', element: <Navigate to='/pricing' replace />},
                                    {
                                        // Ungated: everybody may ask for help.
                                        path: 'support',
                                        element: <SupportPage />,
                                    },
                                    {path: 'support/message', element: <SupportPage />},
                                    {
                                        // Legacy placeholder URL — preserve bookmarks with a replace-redirect so
                                        // the back button never bounces between the two.
                                        path: 'admin/venue',
                                        element: <Navigate to='/admin/settings' replace />,
                                    },
                                ],
                            },
                        ],
                    },
                ],
            },
        ],
    },
    {
        path: '*',
        element: <Navigate to='/' replace/>,
    },
];
