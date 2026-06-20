import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';

describe('DashboardHeader', () => {
    test('renders welcome message, user name, venue name, and date', () => {
        render(
            <DrawerContextProvider>
                <DashboardHeader
                    welcomeMessage='Good evening'
                    userName='John'
                    clubName='Club Exclusive'
                    dateLabel='Friday, May 29'
                    onLogout={vi.fn()}
                    isLoggingOut={false}
                />
            </DrawerContextProvider>
        );

        expect(screen.getByText('Good evening')).toBeInTheDocument();
        expect(screen.getByText('John')).toBeInTheDocument();
        expect(screen.getByText('Club Exclusive')).toBeInTheDocument();
        expect(screen.getByText('Friday, May 29')).toBeInTheDocument();
    });

    test('renders Log Out button enabled when not logging out', () => {
        render(
            <DrawerContextProvider>
                <DashboardHeader
                welcomeMessage='Hi'
                userName='Test'
                clubName='Club'
                dateLabel='Today'
                onLogout={vi.fn()}
                isLoggingOut={false}
            />
                </DrawerContextProvider>
        );

        const button = screen.getByRole('button', {name: /log out/i, hidden: true});
        expect(button).toBeInTheDocument();
        expect(button).not.toBeDisabled();
    });

    test('disables button and shows "Logging out..." when logging out', () => {
        render(
            <DrawerContextProvider>
                <DashboardHeader
                welcomeMessage='Hi'
                userName='Test'
                clubName='Club'
                dateLabel='Today'
                onLogout={vi.fn()}
                isLoggingOut={true}
            />
                </DrawerContextProvider>
        );

        const button = screen.getByRole('button', {name: /logging out/i, hidden: true});
        expect(button).toBeInTheDocument();
        expect(button).toBeDisabled();
    });

    test('calls onLogout when Log Out button is clicked', async () => {
        const onLogout = vi.fn();
        render(
            <DrawerContextProvider>
                <DashboardHeader
                welcomeMessage='Hi'
                userName='Test'
                clubName='Club'
                dateLabel='Today'
                onLogout={onLogout}
                isLoggingOut={false}
            />
                </DrawerContextProvider>
        );

        fireEvent.click(screen.getByRole('button', {name: /log out/i, hidden: true}));

        expect(onLogout).toHaveBeenCalledTimes(1);
    });
});
