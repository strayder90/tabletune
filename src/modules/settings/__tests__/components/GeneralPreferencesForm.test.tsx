import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen, within} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import GeneralPreferencesForm from '@modules/settings/components/GeneralPreferencesForm';
import type {AppUser} from '@/types/firestore';

const {mockMutateAsync, mutationState} = vi.hoisted(() => ({
    mockMutateAsync: vi.fn(),
    mutationState: {isPending: false},
}));

vi.mock('@/hooks/users.hooks', () => ({
    useUpdateUser: () => ({mutateAsync: mockMutateAsync, isPending: mutationState.isPending}),
}));

const baseUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@tabletune.test',
    phone: '+1 555 0100',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

function renderForm(user: AppUser = baseUser): void {
    render(
        <ThemeProvider>
            <GeneralPreferencesForm user={user} />
        </ThemeProvider>
    );
}

async function selectOption(label: string, optionText: string): Promise<void> {
    fireEvent.mouseDown(screen.getByLabelText(label));

    const listbox = await screen.findByRole('listbox', {hidden: true});

    fireEvent.click(within(listbox).getByText(optionText));
}

async function submit(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name: /Save preferences/}));
    });
}

describe('GeneralPreferencesForm', () => {
    beforeEach(() => {
        mockMutateAsync.mockReset();
        mockMutateAsync.mockResolvedValue(undefined);
        mutationState.isPending = false;
    });

    test('given a profile without preferences, when rendered, then each select shows the documented default', () => {
        renderForm();

        expect(screen.getByLabelText('Timezone')).toHaveTextContent('UTC');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('USD — US Dollar');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('MMM D, YYYY (Jan 5, 2026)');
    });

    test('given stored preferences, when rendered, then the selects display the stored values', () => {
        renderForm({
            ...baseUser,
            preferences: {timezone: 'Europe/London', currency: 'EUR', dateFormat: 'DD/MM/YYYY'},
        });

        expect(screen.getByLabelText('Timezone')).toHaveTextContent('London (GMT/BST)');
        expect(screen.getByLabelText('Currency')).toHaveTextContent('EUR — Euro');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('DD/MM/YYYY (05/01/2026)');
    });

    test('given a profile without preferences, when submitted, then the defaults are written', async () => {
        renderForm();

        await submit();

        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                preferences: {timezone: 'UTC', currency: 'USD', dateFormat: 'MMM D, YYYY'},
                updatedBy: 'user-1',
            },
        });
    });

    test('given a changed timezone, when submitted, then the selection replaces only that preference', async () => {
        renderForm();

        await selectOption('Timezone', 'Tokyo (JST)');

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences).toEqual({
            timezone: 'Asia/Tokyo',
            currency: 'USD',
            dateFormat: 'MMM D, YYYY',
        });
    });

    test('given a changed currency, when submitted, then the selection replaces only that preference', async () => {
        renderForm();

        await selectOption('Currency', 'JPY — Japanese Yen');

        await submit();

        expect(mockMutateAsync.mock.calls[0][0].data.preferences.currency).toBe('JPY');
    });

    test('given the write resolves, when the form settles, then the success banner shows', async () => {
        renderForm();

        await submit();

        expect(screen.getByText('Preferences saved.')).toBeInTheDocument();
    });

    test('given the write fails, when the form settles, then the failure message is shown', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Quota exceeded'));

        renderForm();

        await submit();

        expect(screen.getByText('Quota exceeded')).toBeInTheDocument();
        expect(screen.queryByText('Preferences saved.')).not.toBeInTheDocument();
    });

    test('given an unknown stored date format, when rendered, then only that select falls back', () => {
        renderForm({...baseUser, preferences: {timezone: 'Europe/London', currency: 'EUR', dateFormat: 'D/M/YYYY' as never}});

        // A stored value outside the allow-list falls back to the default.
        expect(screen.getByLabelText('Timezone')).toHaveTextContent('London (GMT/BST)');
        expect(screen.getByLabelText('Date format')).toHaveTextContent('MMM D, YYYY (Jan 5, 2026)');
    });

    test('given a still-running write, when rendered, then every control is locked and the button busy', () => {
        mutationState.isPending = true;

        renderForm();

        expect(screen.getByRole('combobox', {name: 'Timezone'})).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('combobox', {name: 'Currency'})).toHaveAttribute('aria-disabled', 'true');
        expect(screen.getByRole('combobox', {name: 'Date format'})).toHaveAttribute('aria-disabled', 'true');

        const button = screen.getByRole('button', {name: /Save preferences/});

        expect(button).toBeDisabled();
        expect(button.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });
});
