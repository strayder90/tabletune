import React from 'react';
import type {RouteObject} from 'react-router-dom';
import {Navigate} from 'react-router-dom';

import AuthorizationLayout from '@modules/authorization/layout/AuthorizationLayout';
import LoginPage from '@modules/authorization/pages/Login';
import Dashboard from '@modules/dashboard/pages/Dashboard';
import AuthorizationGuard from '@modules/authorization/components/AuthorizationGuard';

export const RoutesConfig: RouteObject[] = [
    {
        path: '/',
        element: <AuthorizationLayout/>,
        children: [
            {
                index: true,
                element: <LoginPage/>,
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
        ],
    },
    {
        path: '*',
        element: <Navigate to='/' replace/>,
    },
];
