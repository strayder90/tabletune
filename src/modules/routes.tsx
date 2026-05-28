import React from 'react';
import type {RouteObject} from 'react-router-dom';
import {Navigate} from 'react-router-dom';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import AuthorizationPage from '@modules/authorization/pages/AuthorizationPage';
import Dashboard from '@modules/dashboard/pages/Dashboard';
import EventFloorView from '@modules/dashboard/pages/EventFloorView';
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
                path: '/dashboard',
                element: <Dashboard/>,
            },
            {
                path: '/events/:eventId/floor',
                element: <EventFloorView/>,
            },
        ],
    },
    {
        path: '*',
        element: <Navigate to='/' replace/>,
    },
];
