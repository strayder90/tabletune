import React from 'react';
import type {RouteObject} from 'react-router-dom';
import {Navigate} from 'react-router-dom';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import Dashboard from '@modules/dashboard/pages/Dashboard';
import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';
import EventFloorPage from '@modules/floorEditor/pages/EventFloorPage';
import VenueFloorEditorPage from '@modules/floorEditor/pages/VenueFloorEditorPage';
import VenueSettings from '@modules/venueSettings/pages/VenueSettings';
import EventsPage from '@modules/events/pages/EventsPage';
import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';
import DashboardGuard from '@modules/authorization/components/DashboardGuard';
import OnboardingGuard from '@modules/authorization/components/OnboardingGuard';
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
                        path: 'venues',
                        element: <VenuesPage />,
                    },
                    {
                        path: 'venues/add',
                        element: <VenuesPage />,
                    },
                    {
                        path: 'venues/:venueId/edit',
                        element: <VenuesPage />,
                    },
                ],
            },
            {
                path: 'onboarding',
                element: <VenuesOnboardingPage />,
            },
            {
                path: 'floor-maps',
                element: <FloorMapsPage />,
            },
            {
                path: 'floor-maps/add',
                element: <FloorMapsPage />,
            },
            {
                path: 'floor-maps/:floorMapId/edit',
                element: <FloorMapsPage />,
            },
            {
                path: 'floor-maps/floors/:floorMapId/edit',
                element: <VenueFloorEditorPage />,
            },
            {
                element: <DashboardGuard />,
                children: [
                    {
                        element: <DashboardLayout />,
                        children: [
                            {index: true, element: <Navigate to='/operations/events' replace />},
                            {path: 'dashboard', element: <Dashboard />},
                            {path: 'operations/events/:eventId/floors/:floorId', element: <EventFloorPage />},
                            {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/add', element: <EventFloorPage />},
                            {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/details', element: <EventFloorPage />},
                            {path: 'operations/events/:eventId/floors/:floorId/tables/:tableId/edit', element: <EventFloorPage />},
                            {path: 'operations/events', element: <EventsPage />},
                            {path: 'operations/events/add', element: <EventsPage />},
                            {path: 'operations/events/:eventId/edit', element: <EventsPage />},
                            {path: 'operations/tables', element: <TablesPage />},
                            {path: 'operations/tables/events/:eventId/manage', element: <EventAllTablesPage />},
                            {path: 'operations/reservations', element: <ReservationsPage />},
                            {path: 'operations/reservations/add', element: <ReservationsPage />},
                            {path: 'operations/reservations/:reservationId/details', element: <ReservationsPage />},
                            {path: 'operations/reservations/:reservationId/edit', element: <ReservationsPage />},
                            {path: 'operations/reservations/assign/:reservationId', element: <AssignTablePage />},
                            {path: 'operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit', element: <ReservationFloorPlanPage />},
                            {path: 'admin/staff', element: <StaffPage />},
                            {path: 'admin/staff/add', element: <StaffPage />},
                            {path: 'admin/staff/:staffId/edit', element: <StaffPage />},
                            {path: 'admin/staff/:staffId/details', element: <StaffPage />},
                            {path: 'admin/roles', element: <PermissionsPage />},
                            {path: 'admin/roles/add', element: <PermissionsPage />},
                            {path: 'admin/roles/:roleId/edit', element: <PermissionsPage />},
                            {path: 'admin/venue', element: <VenueSettings />},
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
