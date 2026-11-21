import React from 'react';
import type {RouteObject} from 'react-router-dom';
import {Navigate} from 'react-router-dom';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import Dashboard from '@modules/dashboard/pages/Dashboard';
import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';
import AnalyticsPage from '@modules/analytics/pages/AnalyticsPage';
import EventFloorPage from '@modules/floorEditor/pages/EventFloorPage';
import VenueFloorEditorPage from '@modules/floorEditor/pages/VenueFloorEditorPage';
import SettingsPage from '@modules/settings/pages/SettingsPage';
import AccountSettingsPage from '@modules/settings/pages/AccountSettingsPage';
import SecuritySettingsPage from '@modules/settings/pages/SecuritySettingsPage';
import GeneralSettingsPage from '@modules/settings/pages/GeneralSettingsPage';
import EventsPage from '@modules/events/pages/EventsPage';
import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';
import DashboardGuard from '@modules/authorization/components/DashboardGuard';
import OnboardingGuard from '@modules/authorization/components/OnboardingGuard';
import PermissionGuard from '@modules/authorization/components/PermissionGuard';
import VenuesPage from '@modules/venues/pages/VenuesPage';
import VenuesOnboardingPage from '@modules/venues/pages/VenuesOnboardingPage';
import FloorMapsPage from '@modules/floors/pages/FloorMapsPage';
import {StaffPage} from '@modules/staff';
import {PermissionsPage} from '@modules/permissions';
import TablesPage from '@modules/tables/pages/TablesPage';
import EventAllTablesPage from '@modules/tables/pages/EventAllTablesPage';
import ReservationsPage from '@modules/reservations/pages/ReservationsPage';
import ReservationFloorPlanPage from '@modules/reservations/pages/ReservationFloorPlanPage';
import AssignTablePage from '@modules/reservations/pages/AssignTablePage';
import {PermissionAction} from '@/utils/permission';

const {READ, CREATE, UPDATE} = PermissionAction;

/**
 * Route tree.
 *
 * Guard nesting is deliberate and must stay in this order:
 * `AuthorizationGuard` (is anybody signed in) → `OnboardingGuard` /
 * `DashboardGuard` (does this account belong on this side of the app) →
 * `PermissionGuard` (is this account allowed to do this).
 *
 * `PermissionGuard` deliberately has NO `redirectTo` anywhere in the tree: every
 * candidate bounce target is itself gated, so a redirect would loop. Instead
 * a denied route renders the inline "No access" state, which the operator can
 * escape with "Go back" / the drawer.
 */
export const RoutesConfig: RouteObject[] = [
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
                // /venues is protected: reachable only when onboarding is fully
                // complete (or force-completed via Go to Venues). Direct URL
                // access with incomplete onboarding bounces to /onboarding.
                element: <OnboardingGuard />,
                children: [
                    {
                        // /venues has two audiences whose access is expressed
                        // differently: a venue OWNER holds the `venues` READ
                        // bit, an org-assigned team member (who never owns a
                        // venue, so never carries that bit) holds the
                        // `venues.switch` capability. Gate on either, and the
                        // nested create/edit guards below re-assert the finer
                        // bits so neither audience is handed a write it lacks.
                        //
                        // Both halves are APP-LEVEL only, and the READ bit is not
                        // a data boundary: the rules gate venues WRITES
                        // (`can('venues', n)`, and update/delete additionally
                        // require `resource.data.ownerId == request.auth.uid`),
                        // while `get`/`list` are org-scoped and never mask-gated.
                        // The `venues.switch` capability is seeded true for
                        // hostess/staff so every seeded role can open this page
                        // to pick its active venue (it authorizes no write).
                        element: (
                            <PermissionGuard
                                any={[
                                    {resource: 'venues', action: READ},
                                    {capability: 'venues.switch'},
                                ]}
                            />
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
                                    {path: 'operations/events/:eventId/floors/:floorId', element: <EventFloorPage />},
                                    {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/add', element: <EventFloorPage />},
                                    {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/details', element: <EventFloorPage />},
                                    {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/edit', element: <EventFloorPage />},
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
                                                path: 'operations/events/:eventId/edit',
                                                element: <EventsPage />,
                                            },
                                        ],
                                    },
                                ],
                            },
                            {
                                element: <PermissionGuard resource='tables' action={READ}/>,
                                children: [
                                    {path: 'operations/tables', element: <TablesPage />},
                                    {path: 'operations/tables/events/:eventId/manage', element: <EventAllTablesPage />},
                                ],
                            },
                            {
                                element: <PermissionGuard resource='reservations' action={READ}/>,
                                children: [
                                    {path: 'operations/reservations', element: <ReservationsPage />},
                                    {path: 'operations/reservations/:reservationId/details', element: <ReservationsPage />},
                                    {
                                        element: <PermissionGuard resource='reservations' action={CREATE}/>,
                                        children: [
                                            {
                                                path: 'operations/reservations/add',
                                                element: <ReservationsPage />,
                                            },
                                        ],
                                    },
                                    {
                                        element: <PermissionGuard resource='reservations' action={UPDATE}/>,
                                        children: [
                                            {
                                                path: 'operations/reservations/:reservationId/edit',
                                                element: <ReservationsPage />,
                                            },
                                            {
                                                path: 'operations/reservations/assign/:reservationId',
                                                element: <AssignTablePage />,
                                            },
                                            {
                                                path: 'operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit',
                                                element: <ReservationFloorPlanPage />,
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
    {
        path: '*',
        element: <Navigate to='/' replace/>,
    },
];
