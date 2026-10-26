import React from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useChangeEmailForm} from '@modules/settings/hooks/useChangeEmailForm';
import {EMAIL_MIRROR_ERROR_MESSAGE} from '@modules/settings/utils/submitErrorMessage';
import type {AppUser} from '@/types/firestore';

interface AuthState {
    isPending: boolean;
    error: {code: string; message: string} | null;
}

const {mockChangeEmail, mockResetAuthError, mockMirror, authState, mirrorState} = vi.hoisted(() => ({
    mockChangeEmail: vi.fn(),
    mockResetAuthError: vi.fn(),
    mockMirror: vi.fn(),
    authState: {isPending: false, error: null} as AuthState,
    mirrorState: {isPending: false},
}));

vi.mock('@/hooks/account.hooks', () => ({
    useChangeEmail: () => ({
        changeEmail: mockChangeEmail,
        isPending: authState.isPending,
        error: authState.error,
        reset: mockResetAuthError,
    }),
}));

// The email-change hook mirrors through the NON-rejecting `mutate` overload.
vi.mock('@/hooks/users.hooks', () => ({
    useUpdateUser: () => ({mutate: mockMirror, isPending: mirrorState.isPending}),
}));

const baseUser: AppUser = {
    id: 'user-1',
    organizationId: 'org-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@tabletune.test',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

type FormHook = ReturnType<typeof useChangeEmailForm>;

interface EmailInput {
    newEmail: string;
    currentPassword: string;
}

const VALID_VALUES: EmailInput = {
    newEmail: 'grace@tabletune.test',
    currentPassword: 'old-secret',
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
        const form = useChangeEmailForm(baseUser);

        formRef.current = form;

        return (
            <>
                <label htmlFor='newEmail'>newEmail</label>
                <input id='newEmail' {...form.register('newEmail')} />
                <label htmlFor='currentPassword'>currentPassword</label>
                <input id='currentPassword' type='password' {...form.register('currentPassword')} />
            </>
        );
    }

    render(<Harness />);

    return formRef as {current: FormHook};
}

async function type(values: Partial<EmailInput>): Promise<void> {
    await act(async () => {
        for (const [name, value] of Object.entries(values)) {
            fireEvent.change(screen.getByLabelText(name), {target: {value}});
        }
    });
}

async function submit(result: {current: FormHook}, values: EmailInput = VALID_VALUES): Promise<void> {
    await type(values);

    await act(async () => {
        await result.current.onSubmit();
    });
}

describe('useChangeEmailForm', () => {
    beforeEach(() => {
        mockChangeEmail.mockReset();
        mockChangeEmail.mockResolvedValue(undefined);
        mockResetAuthError.mockReset();
        mockResetAuthError.mockImplementation(() => {
            authState.error = null;
        });
        mockMirror.mockReset();
        // The real `useUpdateUser().mutate` always settles; the default stands in
        // for a successful Firestore mirror so the ref is armed like production.
        mockMirror.mockImplementation((_payload: unknown, options: {onSuccess: () => void}) => {
            options.onSuccess();
        });
        authState.isPending = false;
        authState.error = null;
        mirrorState.isPending = false;
    });

    test('given a valid submit, when the auth change resolves, then the profile mirror runs with the exact payload', async () => {
        // GIVEN a schema-valid email change
        const result = renderForm();

        // WHEN it is submitted and the Auth write settles
        await submit(result);

        // THEN Auth is updated first, with the new address (never the DTO field)
        expect(mockChangeEmail).toHaveBeenCalledWith('old-secret', 'grace@tabletune.test');

        // AND the Firestore mirror follows with exactly the email + audit stamp
        await waitFor(() => expect(mockMirror).toHaveBeenCalledTimes(1));

        const [payload] = mockMirror.mock.calls[0];

        expect(payload).toEqual({
            userId: 'user-1',
            data: {email: 'grace@tabletune.test', updatedBy: 'user-1'},
        });
        expect(Object.keys(payload.data).sort()).toEqual(['email', 'updatedBy']);
    });

    test('given both writes settle, when the hook re-renders, then isSaved is true', async () => {
        const result = renderForm();

        await submit(result);

        await waitFor(() => expect(result.current.isSaved).toBe(true));
        expect(result.current.submitError).toBeNull();
        expect(result.current.authFieldError).toBeNull();
    });

    test('given a blank new address, when submitted, then the schema blocks both writes', async () => {
        const result = renderForm();

        await submit(result, {newEmail: '', currentPassword: 'old-secret'});

        expect(result.current.errors.newEmail?.message).toBe('Email is required');
        expect(mockChangeEmail).not.toHaveBeenCalled();
        expect(mockMirror).not.toHaveBeenCalled();
    });

    test('given a malformed new address, when submitted, then the schema blocks both writes', async () => {
        const result = renderForm();

        await submit(result, {newEmail: 'not-an-email', currentPassword: 'old-secret'});

        expect(result.current.errors.newEmail?.message).toBe('Enter a valid email address');
        expect(mockChangeEmail).not.toHaveBeenCalled();
    });

    test('given the auth change fails, when the submit settles, then the profile mirror never runs', async () => {
        // GIVEN an Auth write that fails (wrong current password)
        mockChangeEmail.mockImplementation(() => {
            authState.error = {code: 'auth/wrong-password', message: 'Incorrect password'};

            return Promise.resolve();
        });

        const result = renderForm();

        // WHEN the form is submitted
        await submit(result);

        // THEN the profile is left alone — mirroring an address the credential
        //      refused would make the two disagree
        expect(mockMirror).not.toHaveBeenCalled();
        expect(result.current.authFieldError).toEqual({field: 'currentPassword', message: 'Incorrect password'});
        expect(result.current.submitError).toBeNull();
        expect(result.current.isSaved).toBe(false);
    });

    test('given an unattributable auth failure, when the submit settles, then it is shown at form level', async () => {
        mockChangeEmail.mockImplementation(() => {
            authState.error = {code: 'auth/too-many-requests', message: 'Too many attempts'};

            return Promise.resolve();
        });

        const result = renderForm();

        await submit(result);

        expect(result.current.authFieldError).toEqual({field: null, message: 'Too many attempts'});
        expect(result.current.submitError).toBe('Too many attempts');
        expect(mockMirror).not.toHaveBeenCalled();
    });

    test('given an address already in use, when the submit settles, then it is attributed to the email field', async () => {
        mockChangeEmail.mockImplementation(() => {
            authState.error = {code: 'auth/email-already-in-use', message: 'That address is taken'};

            return Promise.resolve();
        });

        const result = renderForm();

        await submit(result);

        expect(result.current.authFieldError).toEqual({field: 'email', message: 'That address is taken'});
        expect(result.current.submitError).toBeNull();
    });

    test('given the auth write succeeded but the mirror write fails, when the submit settles, then the partial-success copy is surfaced', async () => {
        // GIVEN a mirror write that rejects (Auth already changed!)
        mockMirror.mockImplementation((_payload: unknown, options: {onError: (cause: unknown) => void}) => {
            options.onError(new Error('Failed to update user user-1: permission denied'));
        });

        const result = renderForm();

        await submit(result);

        // THEN the copy names the partial success and never leaks the raw uid
        await waitFor(() => expect(result.current.submitError).toBe(EMAIL_MIRROR_ERROR_MESSAGE));
        expect(result.current.submitError).not.toContain('user-1');
        expect(result.current.isSaved).toBe(false);
    });

    test('given a failed mirror, when the SAME address is resubmitted, then the mirror is retried and success waits for it', async () => {
        // GIVEN the first mirror write rejects (Auth already changed)
        mockMirror.mockImplementationOnce((_payload: unknown, options: {onError: () => void}) => {
            options.onError();
        });

        const result = renderForm();

        await submit(result);

        await waitFor(() => expect(result.current.submitError).toBe(EMAIL_MIRROR_ERROR_MESSAGE));
        expect(mockMirror).toHaveBeenCalledTimes(1);
        expect(result.current.isSaved).toBe(false);

        // WHEN the identical address is resubmitted (the default mirror succeeds)
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the guard was re-armed on failure: the mirror runs a SECOND time
        //      and success is reported only once it has actually settled
        await waitFor(() => expect(mockMirror).toHaveBeenCalledTimes(2));
        expect(mockMirror.mock.calls[1][0]).toEqual({
            userId: 'user-1',
            data: {email: 'grace@tabletune.test', updatedBy: 'user-1'},
        });
        await waitFor(() => expect(result.current.isSaved).toBe(true));
        expect(result.current.submitError).toBeNull();
    });

    test('given the auth settled but the mirror has not, when the hook renders, then nothing claims success', async () => {
        // GIVEN a mirror write that never settles and whose pending flag is not
        //       reflected in this render (the exact window between the two writes)
        mockMirror.mockImplementation(() => undefined);
        mirrorState.isPending = false;

        const result = renderForm();

        await submit(result);

        await waitFor(() => expect(mockMirror).toHaveBeenCalledTimes(1));

        // THEN success is withheld until the mirror itself settles
        expect(result.current.isSaved).toBe(false);
    });

    test('given the mirror write is still running, when the hook re-renders, then nothing claims success', async () => {
        mirrorState.isPending = true;

        const result = renderForm();

        await submit(result);

        await waitFor(() => expect(mockMirror).toHaveBeenCalledTimes(1));
        expect(result.current.isPending).toBe(true);
        expect(result.current.isSaved).toBe(false);
    });

    test('given the same address is submitted twice, when the hook settles, then it is mirrored exactly once', async () => {
        const result = renderForm();

        await submit(result);

        await waitFor(() => expect(mockMirror).toHaveBeenCalledTimes(1));

        // WHEN the identical address is submitted again
        await act(async () => {
            await result.current.onSubmit();
        });
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the mirror write is not repeated for an address already written
        expect(mockMirror).toHaveBeenCalledTimes(1);
    });

    test('given the auth call reports pending, when the hook renders, then pending is passed through', () => {
        authState.isPending = true;

        const result = renderForm();

        expect(result.current.isPending).toBe(true);
        expect(result.current.isSaved).toBe(false);
    });

    test('given the form surface, when the hook renders, then it exposes the shared security-form contract', () => {
        const result = renderForm();

        expect(Object.keys(result.current).sort()).toEqual([
            'authFieldError',
            'errors',
            'handleSubmit',
            'isPending',
            'isSaved',
            'onSubmit',
            'register',
            'submitError',
        ]);
    });

    test('given a profile, when the form renders, then the new-email field is seeded EMPTY (never the current address)', () => {
        renderForm();

        expect((screen.getByLabelText('newEmail') as HTMLInputElement).value).toBe('');
    });

    test('given the address already on the account, when submitted, then the schema rejects it and no write runs', async () => {
        const result = renderForm();

        await submit(result, {newEmail: baseUser.email, currentPassword: 'old-secret'});

        expect(result.current.errors.newEmail?.message).toBe('That is already your email address.');
        expect(mockChangeEmail).not.toHaveBeenCalled();
        expect(mockMirror).not.toHaveBeenCalled();
    });
});
