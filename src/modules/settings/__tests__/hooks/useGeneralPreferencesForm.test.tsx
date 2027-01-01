import React from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useGeneralPreferencesForm} from '@modules/settings/hooks/useGeneralPreferencesForm';
import {FirestoreServiceError} from '@/services/errors';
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
    phoneNumber: null,
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

type FormHook = ReturnType<typeof useGeneralPreferencesForm>;

interface PreferenceInput {
    timezone: string;
    currency: string;
    dateFormat: string;
}

/**
 * Mounts the hook behind REAL controls, exactly the way the General page does:
 * React Hook Form's `register()` spread supplies each control's `name` and
 * `onChange`, so `fireEvent.change` drives the very handler the form uses —
 * including the field identity RHF reads off `event.target.name`.
 *
 * The returned ref mirrors `renderHook`'s `result`: every render writes the
 * current hook value into it, so assertions read the freshly rendered state.
 */
function renderForm(user: AppUser = baseUser): {current: FormHook} {
    const formRef: {current: FormHook | null} = {current: null};

    function Harness(): React.JSX.Element {
        const form = useGeneralPreferencesForm(user);

        formRef.current = form;

        return (
            <>
                <label htmlFor='timezone'>timezone</label>
                <input id='timezone' {...form.register('timezone')} />
                <label htmlFor='currency'>currency</label>
                <input id='currency' {...form.register('currency')} />
                <label htmlFor='dateFormat'>dateFormat</label>
                <input id='dateFormat' {...form.register('dateFormat')} />
            </>
        );
    }

    render(<Harness />);

    return formRef as {current: FormHook};
}

async function select(values: Partial<PreferenceInput>): Promise<void> {
    await act(async () => {
        for (const [name, value] of Object.entries(values)) {
            fireEvent.change(screen.getByLabelText(name), {target: {value}});
        }
    });
}

describe('useGeneralPreferencesForm', () => {
    beforeEach(() => {
        mockMutateAsync.mockReset();
        mockMutateAsync.mockResolvedValue(undefined);
        mutationState.isPending = false;
    });

    test('given a profile without preferences, when submitted, then the documented defaults are persisted', async () => {
        // GIVEN the optional preferences the user never set
        const result = renderForm();

        // WHEN the untouched form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the resolved defaults are written, never `undefined`
        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                preferences: {timezone: 'UTC', currency: 'EUR', dateFormat: 'DD/MM/YYYY'},
                updatedBy: 'user-1',
            },
        });
    });

    test('given stored preferences, when the untouched form is submitted, then exactly the preference map and audit stamp are written', async () => {
        // GIVEN a profile that already carries preferences
        const user: AppUser = {
            ...baseUser,
            preferences: {timezone: 'Europe/London', currency: 'GBP', dateFormat: 'YYYY-MM-DD'},
        };
        const result = renderForm(user);

        // WHEN the untouched form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the payload is exactly `{preferences, updatedBy}` — never a
        //      spread of the form values, and no other profile field
        const [firstCall] = mockMutateAsync.mock.calls;

        expect(firstCall[0].userId).toBe('user-1');
        expect(Object.keys(firstCall[0].data).sort()).toEqual(['preferences', 'updatedBy']);
        expect(firstCall[0].data.preferences).toEqual({
            timezone: 'Europe/London',
            currency: 'GBP',
            dateFormat: 'YYYY-MM-DD',
        });
    });

    test('given a stored value outside the allow-list, when the form mounts, then the fallback replaces it', async () => {
        // GIVEN a value an older client could have written
        const user: AppUser = {
            ...baseUser,
            preferences: {timezone: 'Mars/Olympus_Mons' as never},
        };
        const result = renderForm(user);

        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the unknown zone never reaches the write
        expect(mockMutateAsync.mock.calls[0][0].data.preferences.timezone).toBe('UTC');
    });

    test('given selected values, when submitted, then the selection is persisted', async () => {
        const result = renderForm();

        await select({
            timezone: 'Asia/Tokyo',
            currency: 'JPY',
            dateFormat: 'YYYY-MM-DD',
        });

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(mockMutateAsync.mock.calls[0][0].data.preferences).toEqual({
            timezone: 'Asia/Tokyo',
            currency: 'JPY',
            dateFormat: 'YYYY-MM-DD',
        });
    });

    test('given a value outside the allow-list, when submitted, then the schema blocks the write', async () => {
        const result = renderForm();

        await select({currency: 'XXX'});

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.errors.currency).toBeDefined();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given the update resolves, when the submit settles, then isSaved is true', async () => {
        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.isSaved).toBe(true);
        expect(result.current.submitError).toBeNull();
    });

    test('given the update rejects, when the submit settles, then the failure message is surfaced', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Quota exceeded'));

        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.submitError).toMatchObject({title: 'Your preferences weren’t saved'});
        expect(result.current.isSaved).toBe(false);
    });

    test('given a previous success, when the next submit fails, then the stale success is cleared first', async () => {
        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.isSaved).toBe(true);

        // WHEN the following submit fails
        mockMutateAsync.mockRejectedValue(new Error('Offline'));

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.isSaved).toBe(false);
        expect(result.current.submitError).toMatchObject({title: 'Your preferences weren’t saved'});
    });

    test('given the mutation reports pending, when the hook renders, then pending is passed through', () => {
        mutationState.isPending = true;

        const result = renderForm();

        expect(result.current.isPending).toBe(true);
        expect(result.current.isSaved).toBe(false);
    });

    test('given the update rejects with a Firestore service error, when the submit settles, then the uid-free copy is surfaced', async () => {
        mockMutateAsync.mockRejectedValue(
            new FirestoreServiceError('firestore/unknown', 'Failed to update user user-1: unavailable')
        );

        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.submitError).toMatchObject({title: 'Your preferences weren’t saved', code: 'TT-APP-001'});
        expect(JSON.stringify(result.current.submitError)).not.toContain('user-1');
        expect(result.current.isSaved).toBe(false);
    });

    test('given a submit in flight, when onSubmit fires again, then the duplicate is ignored', async () => {
        let release: (() => void) | undefined;
        mockMutateAsync.mockImplementation(() => new Promise<void>((resolve) => { release = resolve; }));

        const result = renderForm();

        await act(async () => {
            void result.current.onSubmit();
            void result.current.onSubmit();
            await new Promise((resolve) => { setTimeout(resolve, 0); });
        });

        expect(mockMutateAsync).toHaveBeenCalledTimes(1);

        await act(async () => {
            release?.();
            await new Promise((resolve) => { setTimeout(resolve, 0); });
        });
    });

    test('given the form surface, when the hook renders, then it adds the RHF control the selects need', () => {
        const result = renderForm();

        expect(Object.keys(result.current).sort()).toEqual([
            'control',
            'errors',
            'handleSubmit',
            'isPending',
            'isSaved',
            'onSubmit',
            'register',
            'resetToDefaults',
            'submitError',
        ]);
        expect(result.current.control).toBeDefined();
    });

    test('a reset selects the defaults without saving them, and is ignored while a save is on its way', async () => {
        let release: (() => void) | undefined;

        mockMutateAsync.mockImplementationOnce(() => new Promise<void>((resolve) => { release = resolve; }));
        const result = renderForm({...baseUser, preferences: {timezone: 'Europe/London', currency: 'GBP', dateFormat: 'YYYY-MM-DD'}});

        await act(async () => { void result.current.onSubmit(); });
        act(() => result.current.resetToDefaults());
        expect(screen.getByLabelText('timezone')).toHaveValue('Europe/London');

        await act(async () => { release?.(); });
        expect(result.current.isSaved).toBe(true);
        act(() => result.current.resetToDefaults());
        expect(screen.getByLabelText('timezone')).toHaveValue('UTC');
        expect(result.current.isSaved).toBe(false);
        expect(mockMutateAsync).toHaveBeenCalledOnce();
    });
});
