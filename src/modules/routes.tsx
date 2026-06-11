import React from 'react';
import type {RouteObject} from 'react-router-dom';
import {Navigate} from 'react-router-dom';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import Dashboard from '@modules/dashboard/pages/Dashboard';
import DashboardLayout from '@modules/dashboard/layout/DashboardLayout';
import FloorEditorPage from '@modules/floorEditor/pages/FloorEditorPage';
import PlaceholderPage from '@modules/dashboard/pages/PlaceholderPage';
import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';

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
                element: <DashboardLayout />,
                children: [
                    {index: true, element: <Navigate to='/dashboard' replace />},
                    {path: 'dashboard', element: <Dashboard />},
                    {path: 'events/:eventId/floor', element: <FloorEditorPage />},
                    {path: 'operations/events', element: <PlaceholderPage title='Events Management' phase='2' />},
                    {path: 'operations/tables', element: <PlaceholderPage title='Table Management' phase='2' />},
                    {path: 'operations/reservations', element: <PlaceholderPage title='Reservations' phase='3' />},
                    {path: 'admin/staff', element: <PlaceholderPage title='Staff & Users' phase='4' />},
                    {path: 'admin/permissions', element: <PlaceholderPage title='Permissions & Roles' phase='4' />},
                    {path: 'admin/venue', element: <PlaceholderPage title='Venue Settings' phase='4' />},
                ],
            },
        ],
    },
    {
        path: '*',
        element: <Navigate to='/' replace/>,
    },
];
