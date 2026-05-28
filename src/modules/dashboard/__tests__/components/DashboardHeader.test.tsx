import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import DashboardHeader from '@modules/dashboard/components/DashboardHeader';

describe('DashboardHeader', () => {
    test('renders welcome message, user name, club name, and date', () => {
        render(
            <DashboardHeader
                welcomeMessage='Good evening'
                userName='John'
                clubName='Club Exclusive'
                dateLabel='Friday, May 29'
                onLogout={vi.fn()}
                isLoggingOut={false}
            />,
        );

        expect(screen.getByText('Good evening')).toBeInTheDocument();
        expect(screen.getByText('John')).toBeInTheDocument();
        expect(screen.getByText('Club Exclusive')).toBeInTheDocument();
        expect(screen.getByText('Friday, May 29')).toBeInTheDocument();
    });

    test('renders Log Out button enabled when not logging out', () => {
        render(
            <DashboardHeader
                welcomeMessage='Hi'
                userName='Test'
                clubName='Club'
                dateLabel='Today'
                onLogout={vi.fn()}
                isLoggingOut={false}
            />,
        );

        const button = screen.getByRole('button', {name: /log out/i});
        expect(button).toBeInTheDocument();
        expect(button).not.toBeDisabled();
    });

    test('disables button and shows "Logging out..." when logging out', () => {
        render(
            <DashboardHeader
                welcomeMessage='Hi'
                userName='Test'
                clubName='Club'
                dateLabel='Today'
                onLogout={vi.fn()}
                isLoggingOut={true}
            />,
        );

        const button = screen.getByRole('button', {name: /logging out/i});
        expect(button).toBeInTheDocument();
        expect(button).toBeDisabled();
    });

    test('calls onLogout when Log Out button is clicked', async () => {
        const onLogout = vi.fn();
        render(
            <DashboardHeader
                welcomeMessage='Hi'
                userName='Test'
                clubName='Club'
                dateLabel='Today'
                onLogout={onLogout}
                isLoggingOut={false}
            />,
        );

        fireEvent.click(screen.getByRole('button', {name: /log out/i}));

        expect(onLogout).toHaveBeenCalledTimes(1);
    });
});
