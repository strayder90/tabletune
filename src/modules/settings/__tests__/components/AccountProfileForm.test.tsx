import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import AccountProfileForm from '@modules/settings/components/AccountProfileForm';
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
            <AccountProfileForm user={user} />
        </ThemeProvider>
    );
}

async function submit(): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', {name: /Save/}));
    });
}

describe('AccountProfileForm', () => {
    beforeEach(() => {
        mockMutateAsync.mockReset();
        mockMutateAsync.mockResolvedValue(undefined);
        mutationState.isPending = false;
    });

    test('given a profile, when rendered, then the section heading and seeded inputs appear', () => {
        renderForm();

        expect(screen.getByRole('heading', {name: 'Profile'})).toBeInTheDocument();
        expect(screen.getByLabelText(/First name/)).toHaveValue('Ada');
        expect(screen.getByLabelText(/Last name/)).toHaveValue('Lovelace');
        expect(screen.getByLabelText(/Phone/)).toHaveValue('+1 555 0100');
        expect(screen.getByRole('button', {name: /Save/})).toBeInTheDocument();
    });

    test('given the optional phone, when rendered, then its help text explains the field', () => {
        renderForm();

        expect(screen.getByText('Optional — used for staff contact only.')).toBeInTheDocument();
    });

    test('given a profile without a phone, when rendered, then the phone input starts empty', () => {
        renderForm({...baseUser, phone: undefined});

        expect(screen.getByLabelText(/Phone/)).toHaveValue('');
    });

    test('given edited values, when the form is submitted, then the exact profile write runs', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/First name/), {target: {value: 'Grace'}});
        fireEvent.change(screen.getByLabelText(/Last name/), {target: {value: 'Hopper'}});
        fireEvent.change(screen.getByLabelText(/Phone/), {target: {value: '+1 555 0199'}});

        await submit();

        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                firstName: 'Grace',
                lastName: 'Hopper',
                phone: '+1 555 0199',
                updatedBy: 'user-1',
            },
        });
    });

    test('given a blank first name, when submitted, then the field reports its error and no write runs', async () => {
        renderForm();

        fireEvent.change(screen.getByLabelText(/First name/), {target: {value: '   '}});

        await submit();

        expect(screen.getByText('First name is required')).toBeInTheDocument();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given the write resolves, when the form settles, then the success banner shows', async () => {
        renderForm();

        await submit();

        expect(screen.getByText('Profile updated.')).toBeInTheDocument();
    });

    test('given the write fails, when the form settles, then the failure message is shown', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Permission denied'));

        renderForm();

        await submit();

        expect(screen.getByText('Permission denied')).toBeInTheDocument();
        expect(screen.queryByText('Profile updated.')).not.toBeInTheDocument();
    });

    test('given a still-running write, when rendered, then the form is locked and the button busy', () => {
        mutationState.isPending = true;

        renderForm();

        expect(screen.getByLabelText(/First name/)).toBeDisabled();
        expect(screen.getByLabelText(/Last name/)).toBeDisabled();
        expect(screen.getByLabelText(/Phone/)).toBeDisabled();

        const button = screen.getByRole('button', {name: /Save/});

        expect(button).toBeDisabled();
        expect(button.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
    });
});
