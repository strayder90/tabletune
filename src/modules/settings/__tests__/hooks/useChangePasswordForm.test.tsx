import React from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useChangePasswordForm} from '@modules/settings/hooks/useChangePasswordForm';

interface AuthState {
    isPending: boolean;
    error: {code: string; message: string} | null;
}

const {mockChangePassword, mockReset, authState} = vi.hoisted(() => ({
    mockChangePassword: vi.fn(),
    mockReset: vi.fn(),
    authState: {isPending: false, error: null} as AuthState,
}));

vi.mock('@/hooks/account.hooks', () => ({
    useChangePassword: () => ({
        changePassword: mockChangePassword,
        isPending: authState.isPending,
        error: authState.error,
        reset: mockReset,
    }),
}));

type FormHook = ReturnType<typeof useChangePasswordForm>;

interface Triad {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

const VALID_TRIAD: Triad = {
    currentPassword: 'old-secret',
    newPassword: 'new-secret-1',
    confirmPassword: 'new-secret-1',
};

/**
 * Mounts the hook behind REAL inputs, exactly the way the Security page does:
 * React Hook Form's `register()` spread supplies each input's `name`, `ref` and
 * `onChange`, so `fireEvent.change` drives the very handler the form uses —
 * including the field identity RHF reads off `event.target.name`.
 *
 * The returned ref mirrors `renderHook`'s `result`: every render writes the
 * current hook value into it, so assertions read the freshly rendered state.
 */
function renderForm(): {current: FormHook} {
    const formRef: {current: FormHook | null} = {current: null};

    function Harness(): React.JSX.Element {
        const form = useChangePasswordForm();

        formRef.current = form;

        return (
            <>
                <label htmlFor='currentPassword'>currentPassword</label>
                <input id='currentPassword' type='password' {...form.register('currentPassword')} />
                <label htmlFor='newPassword'>newPassword</label>
                <input id='newPassword' type='password' {...form.register('newPassword')} />
                <label htmlFor='confirmPassword'>confirmPassword</label>
                <input id='confirmPassword' type='password' {...form.register('confirmPassword')} />
            </>
        );
    }

    render(<Harness />);

    return formRef as {current: FormHook};
}

async function type(values: Partial<Triad>): Promise<void> {
    await act(async () => {
        for (const [name, value] of Object.entries(values)) {
            fireEvent.change(screen.getByLabelText(name), {target: {value}});
        }
    });
}

describe('useChangePasswordForm', () => {
    beforeEach(() => {
        mockChangePassword.mockReset();
        mockChangePassword.mockResolvedValue(undefined);
        mockReset.mockReset();
        authState.isPending = false;
        authState.error = null;
    });

    test('given an empty form, when submitted, then the schema blocks the submit and no auth call is made', async () => {
        // GIVEN a freshly mounted, untouched form
        const result = renderForm();

        // WHEN the empty form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN every required field reports its own message and nothing was sent
        expect(result.current.errors.currentPassword?.message).toBe('Current password is required');
        expect(result.current.errors.newPassword?.message).toBe('At least 8 characters');
        expect(result.current.errors.confirmPassword?.message).toBe('Please confirm your new password');
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    test('given a mismatched confirmation, when submitted, then the message lands on the confirmation field', async () => {
        const result = renderForm();

        await type({
            currentPassword: 'old-secret',
            newPassword: 'new-secret-1',
            confirmPassword: 'different-1',
        });

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.errors.confirmPassword?.message).toBe('Passwords do not match');
        expect(mockChangePassword).not.toHaveBeenCalled();
    });

    test('given a valid form, when submitted, then the previous error is cleared first and isSaved settles true', async () => {
        // GIVEN a valid triad the user typed
        const result = renderForm();

        await type(VALID_TRIAD);

        // WHEN the form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the stale failure was reset BEFORE the call and success is derived
        //      from the settled, error-free state
        expect(mockReset).toHaveBeenCalledTimes(1);
        expect(mockReset.mock.invocationCallOrder[0]).toBeLessThan(mockChangePassword.mock.invocationCallOrder[0]);
        expect(mockChangePassword).toHaveBeenCalledWith('old-secret', 'new-secret-1');
        expect(result.current.isSaved).toBe(true);
        expect(result.current.submitError).toBeNull();
        expect(result.current.authFieldError).toBeNull();
    });

    test('given an auth failure attributed to an input, when the hook settles, then it renders on that field only', () => {
        // GIVEN a wrong current password
        authState.error = {code: 'auth/wrong-password', message: 'Incorrect password'};

        const result = renderForm();

        // THEN it is attributed to `currentPassword`; the form level stays empty
        expect(result.current.authFieldError).toEqual({field: 'currentPassword', message: 'Incorrect password'});
        expect(result.current.submitError).toBeNull();
        expect(result.current.isSaved).toBe(false);
    });

    test('given a weak-password failure, when the hook settles, then it is attributed to the new password', () => {
        authState.error = {code: 'auth/weak-password', message: 'Password is too weak'};

        const result = renderForm();

        expect(result.current.authFieldError).toEqual({field: 'newPassword', message: 'Password is too weak'});
        expect(result.current.submitError).toBeNull();
    });

    test('given an unattributable auth failure, when the hook settles, then it is shown at form level', () => {
        // GIVEN a throttling failure — no single input can fix it
        authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

        const result = renderForm();

        // THEN the form-level alert carries it and no field claims it
        expect(result.current.authFieldError).toEqual({field: null, message: 'Too many attempts'});
        expect(result.current.submitError).toMatchObject({code: 'TT-AUTH-003'});
        expect(result.current.isSaved).toBe(false);
    });

    test('given a still-running auth call, when the hook renders, then nothing claims success yet', async () => {
        // GIVEN a submit whose auth call has not settled
        authState.isPending = true;

        const result = renderForm();

        await type(VALID_TRIAD);

        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN pending is passed through and isSaved stays false
        expect(result.current.isPending).toBe(true);
        expect(result.current.isSaved).toBe(false);
    });

    test('given the form surface, when the hook renders, then it exposes the shared security-form contract', () => {
        const result = renderForm();

        expect(Object.keys(result.current).sort()).toEqual([
            'authFieldError',
            'clearForm',
            'errors',
            'handleSubmit',
            'isPending',
            'isSaved',
            'onSubmit',
            'register',
            'submitError',
        ]);
    });

    test('given a submit in flight, when onSubmit fires again, then the duplicate is ignored', async () => {
        // GIVEN an auth call that has not settled
        let release: (() => void) | undefined;
        mockChangePassword.mockImplementation(() => new Promise<void>((resolve) => { release = resolve; }));

        const result = renderForm();
        await type(VALID_TRIAD);

        // WHEN two submits land in the same tick (Enter + click before re-render)
        await act(async () => {
            void result.current.onSubmit();
            void result.current.onSubmit();
            await new Promise((resolve) => { setTimeout(resolve, 0); });
        });

        // THEN only ONE re-authenticate + update pair ran
        expect(mockChangePassword).toHaveBeenCalledTimes(1);

        await act(async () => {
            release?.();
            await new Promise((resolve) => { setTimeout(resolve, 0); });
        });
    });

    test('given a successful change, when it settles, then the password fields are cleared', async () => {
        const result = renderForm();

        await type(VALID_TRIAD);
        await act(async () => {
            await result.current.onSubmit();
        });

        const current = screen.getByLabelText('currentPassword') as HTMLInputElement;
        const next = screen.getByLabelText('newPassword') as HTMLInputElement;
        const confirm = screen.getByLabelText('confirmPassword') as HTMLInputElement;

        expect(result.current.isSaved).toBe(true);
        expect(current.value).toBe('');
        expect(next.value).toBe('');
        expect(confirm.value).toBe('');
    });

    test('given a success banner, when the user edits a field again, then the stale success is cleared', async () => {
        const result = renderForm();

        await type(VALID_TRIAD);
        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.isSaved).toBe(true);

        // WHEN the user starts typing again
        await type({currentPassword: 'does-not-matter'});

        // THEN the retained success state is dropped
        expect(result.current.isSaved).toBe(false);
    });
});
