import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

const mockUseActiveVenue = vi.fn();

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => mockUseActiveVenue(),
}));

import DashboardHeader from '@modules/dashboard/components/DashboardHeader';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';

describe('DashboardHeader', () => {
    test('renders welcome message, user name, venue name, and date', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Club Exclusive',
            isLoading: false,
            venues: [{id: 'venue-1', name: 'Club Exclusive'}],
        });

        render(
            <DrawerContextProvider>
                <DashboardHeader
                    welcomeMessage='Good evening'
                    userName='John'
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
        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    });

    test('renders Log Out button enabled when not logging out', () => {
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Club',
            isLoading: false,
            venues: [{id: 'venue-1', name: 'Club'}],
        });

        render(
            <DrawerContextProvider>
                <DashboardHeader
                    welcomeMessage='Hi'
                    userName='Test'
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
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Club',
            isLoading: false,
            venues: [{id: 'venue-1', name: 'Club'}],
        });

        render(
            <DrawerContextProvider>
                <DashboardHeader
                    welcomeMessage='Hi'
                    userName='Test'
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
        mockUseActiveVenue.mockReturnValue({
            id: 'venue-1',
            name: 'Club',
            isLoading: false,
            venues: [{id: 'venue-1', name: 'Club'}],
        });

        render(
            <DrawerContextProvider>
                <DashboardHeader
                    welcomeMessage='Hi'
                    userName='Test'
                    dateLabel='Today'
                    onLogout={onLogout}
                    isLoggingOut={false}
                />
            </DrawerContextProvider>
        );

        fireEvent.click(screen.getByRole('button', {name: /log out/i, hidden: true}));

        expect(onLogout).toHaveBeenCalledTimes(1);
    });

    test('does not render venue name or combobox when active venue name is undefined', () => {
        mockUseActiveVenue.mockReturnValue({
            id: undefined,
            name: undefined,
            isLoading: true,
            venues: [],
        });

        render(
            <DrawerContextProvider>
                <DashboardHeader
                    welcomeMessage='Hi'
                    userName='Test'
                    dateLabel='Today'
                    onLogout={vi.fn()}
                    isLoggingOut={false}
                />
            </DrawerContextProvider>
        );

        expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
        expect(screen.queryByText('Club Exclusive')).not.toBeInTheDocument();
    });
});
