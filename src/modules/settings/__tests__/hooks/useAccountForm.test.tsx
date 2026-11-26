import React from 'react';
import {act, fireEvent, render} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {useAccountForm} from '@modules/settings/hooks/useAccountForm';
import {PROFILE_WRITE_ERROR_MESSAGE} from '@modules/settings/utils/submitErrorMessage';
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
    phone: '+1 555 0100',
    role: 'manager',
    venueIds: ['venue-1'],
    isActive: true,
    createdAt: '',
    updatedAt: '',
    createdBy: null,
    updatedBy: null,
};

type FormHook = ReturnType<typeof useAccountForm>;

interface ProfileInput {
    firstName: string;
    lastName: string;
    phone: string;
}

/**
 * Mounts the hook behind REAL inputs, exactly the way the Account page does:
 * React Hook Form's `register()` spread supplies each input's `name`, `ref` and
 * `onChange`, so `fireEvent.change` drives the very handler the form uses —
 * including the field identity RHF reads off `event.target.name`.
 *
 * The returned ref mirrors `renderHook`'s `result`: every render writes the
 * current hook value into it, so assertions read the freshly rendered state.
 */
interface RenderedForm {
    current: FormHook;
    rerenderWith: (user: AppUser) => void;
}

function renderForm(user: AppUser = baseUser): RenderedForm {
    const formRef: {current: FormHook | null} = {current: null};

    function Harness({user: seed}: {user: AppUser}): React.JSX.Element {
        const form = useAccountForm(seed);

        formRef.current = form;

        return (
            <>
                <label htmlFor='firstName'>firstName</label>
                <input id='firstName' {...form.register('firstName')} />
                <label htmlFor='lastName'>lastName</label>
                <input id='lastName' {...form.register('lastName')} />
                <label htmlFor='phone'>phone</label>
                <input id='phone' {...form.register('phone')} />
            </>
        );
    }

    const view = render(<Harness user={user} />);

    return {
        get current(): FormHook {
            return formRef.current as FormHook;
        },
        rerenderWith: (nextUser: AppUser) => view.rerender(<Harness user={nextUser} />),
    };
}

/** Types into the real, registered inputs. */
async function type(values: Partial<ProfileInput>): Promise<void> {
    await act(async () => {
        for (const [name, value] of Object.entries(values)) {
            fireEvent.change(document.querySelector(`#${name}`) as HTMLInputElement, {target: {value}});
        }
    });
}

describe('useAccountForm', () => {
    beforeEach(() => {
        mockMutateAsync.mockReset();
        mockMutateAsync.mockResolvedValue(undefined);
        mutationState.isPending = false;
    });

    test('given a profile, when the untouched form is submitted, then the exact update DTO is sent', async () => {
        // GIVEN the signed-in profile seed
        const result = renderForm();

        // WHEN the untouched form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the payload is exactly the editable slice + the audit stamp
        expect(mockMutateAsync).toHaveBeenCalledTimes(1);
        expect(mockMutateAsync).toHaveBeenCalledWith({
            userId: 'user-1',
            data: {
                firstName: 'Ada',
                lastName: 'Lovelace',
                phoneNumber: '+1 555 0100',
                updatedBy: 'user-1',
            },
        });

        const [firstCall] = mockMutateAsync.mock.calls;

        expect(Object.keys(firstCall[0].data).sort()).toEqual(['firstName', 'lastName', 'phoneNumber', 'updatedBy']);
    });

    test('given only the legacy phone field, when the form renders and submits, then it seeds and writes phoneNumber', async () => {
        // GIVEN a profile doc that predates the canonical field
        const legacy = {...baseUser, phoneNumber: undefined, phone: '+1 555 0100'};
        const result = renderForm(legacy);

        // THEN the legacy value still seeds the form field
        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0100');

        // WHEN the form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN only the canonical key reaches Firestore and the legacy field is not written
        expect(mockMutateAsync.mock.calls[0][0].data).toEqual({
            firstName: 'Ada',
            lastName: 'Lovelace',
            phoneNumber: '+1 555 0100',
            updatedBy: 'user-1',
        });
        expect(mockMutateAsync.mock.calls[0][0].data).not.toHaveProperty('phone');
    });

    test('given both phone fields, when the form renders, then phoneNumber wins over legacy phone', () => {
        // GIVEN a profile doc that still carries a stale legacy value
        const both = {...baseUser, phoneNumber: '+1 555 0200', phone: '+1 555 0199'};

        // WHEN the form renders
        renderForm(both);

        // THEN the canonical value seeds the form field
        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0200');
    });

    test('given edited values, when the form is submitted, then the typed values are written', async () => {
        const result = renderForm();

        await type({
            firstName: 'Grace',
            lastName: 'Hopper',
            phone: '+1 555 0199',
        });

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(mockMutateAsync.mock.calls[0][0].data).toEqual({
            firstName: 'Grace',
            lastName: 'Hopper',
            phoneNumber: '+1 555 0199',
            updatedBy: 'user-1',
        });
    });

    test('given a profile without a phone, when submitted, then the phone is normalised to an empty string', async () => {
        // GIVEN the optional phone the user never filled in
        const result = renderForm({...baseUser, phone: undefined});

        // WHEN the form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the write carries an explicit empty string, never undefined
        expect(mockMutateAsync.mock.calls[0][0].data.phoneNumber).toBe('');
    });

    test('given an empty phone, when the form is submitted, then the optional field is accepted as blank', async () => {
        const result = renderForm();

        await type({phone: ''});

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.errors.phone).toBeUndefined();
        expect(mockMutateAsync.mock.calls[0][0].data.phoneNumber).toBe('');
    });

    test('given a blank first name, when submitted, then the schema blocks the write', async () => {
        const result = renderForm();

        await type({firstName: '   '});

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.errors.firstName?.message).toBe('First name is required');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given an implausible phone, when submitted, then the schema blocks the write', async () => {
        const result = renderForm();

        await type({phone: 'call me'});

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.errors.phone?.message).toBe('Enter a valid phone number');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given the update resolves, when the submit settles, then isSaved is true and no error is shown', async () => {
        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.isSaved).toBe(true);
        expect(result.current.submitError).toBeNull();
    });

    test('given the update rejects with an Error, when the submit settles, then its message is surfaced', async () => {
        mockMutateAsync.mockRejectedValue(new Error('Permission denied'));

        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.submitError).toBe('Permission denied');
        expect(result.current.isSaved).toBe(false);
    });

    test('given the update rejects with an unusable value, when the submit settles, then the fallback copy is surfaced', async () => {
        mockMutateAsync.mockRejectedValue({code: 'unavailable'});

        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        expect(result.current.submitError).toBe('Something went wrong. Please try again.');
        expect(result.current.isSaved).toBe(false);
    });

    test('given a previous success, when the next submit fails, then the stale success is cleared first', async () => {
        // GIVEN a submit that succeeded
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

        // THEN the stale success banner cannot sit above the fresh failure
        expect(result.current.isSaved).toBe(false);
        expect(result.current.submitError).toBe('Offline');
    });

    test('given the mutation reports pending, when the hook renders, then pending is passed through', () => {
        mutationState.isPending = true;

        const result = renderForm();

        expect(result.current.isPending).toBe(true);
        expect(result.current.isSaved).toBe(false);
    });

    test('given the update rejects with a Firestore service error, when the submit settles, then the uid-free copy is surfaced', async () => {
        // GIVEN the real shape `updateUser` rejects with
        mockMutateAsync.mockRejectedValue(
            new FirestoreServiceError('firestore/unknown', 'Failed to update user user-1: boost::bad_any_cast')
        );

        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the internal uid is never shown to the operator
        expect(result.current.submitError).toBe(PROFILE_WRITE_ERROR_MESSAGE);
        expect(result.current.submitError).not.toContain('user-1');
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

    test('given a partial profile with absent names, when the form renders, then the seeds never fall back to undefined', async () => {
        // GIVEN a profile document that never stored a first/last name
        const partial = {...baseUser, firstName: undefined, lastName: undefined} as unknown as AppUser;

        const result = renderForm(partial);

        // THEN the registered inputs start empty — never the literal `undefined`
        expect((document.querySelector('#firstName') as HTMLInputElement).value).toBe('');
        expect((document.querySelector('#lastName') as HTMLInputElement).value).toBe('');

        // WHEN the untouched form is submitted
        await act(async () => {
            await result.current.onSubmit();
        });

        // THEN the string branch of the schema reports — `undefined` never reached it
        expect(result.current.errors.firstName?.message).toBe('First name is required');
        expect(result.current.errors.lastName?.message).toBe('Last name is required');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given the form surface, when the hook renders, then it exposes the shared settings-form contract plus resetForm', () => {
        const result = renderForm();

        expect(Object.keys(result.current).sort()).toEqual([
            'errors',
            'handleSubmit',
            'isPending',
            'isSaved',
            'onSubmit',
            'register',
            'resetForm',
            'submitError',
        ]);
    });

    // ── Local reset ──

    test('given edited values, when resetForm runs, then the profile seeds are restored without a write', async () => {
        const result = renderForm();

        await type({firstName: 'Grace', lastName: 'Hopper', phone: '+1 555 0199'});
        await act(async () => {
            result.current.resetForm();
        });

        expect((document.querySelector('#firstName') as HTMLInputElement).value).toBe('Ada');
        expect((document.querySelector('#lastName') as HTMLInputElement).value).toBe('Lovelace');
        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0100');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given both phone fields, when resetForm runs, then the canonical phoneNumber is restored', async () => {
        const both = {...baseUser, phoneNumber: '+1 555 0200', phone: '+1 555 0199'};
        const result = renderForm(both);

        await type({phone: '+1 555 0300'});
        await act(async () => {
            result.current.resetForm();
        });

        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0200');
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given a partial profile, when resetForm runs, then absent names reset to empty strings', async () => {
        const partial = {...baseUser, firstName: undefined, lastName: undefined, phone: undefined} as unknown as AppUser;
        const result = renderForm(partial);

        await type({firstName: 'Grace', phone: '+1 555 0199'});
        await act(async () => {
            result.current.resetForm();
        });

        expect((document.querySelector('#firstName') as HTMLInputElement).value).toBe('');
        expect((document.querySelector('#lastName') as HTMLInputElement).value).toBe('');
        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('');
    });

    test('given a changed profile seed, when resetForm runs, then the currently rendered values are restored', async () => {
        const result = renderForm();

        await type({firstName: 'Grace'});
        result.rerenderWith({...baseUser, firstName: 'Updated', lastName: 'Name', phone: '+1 555 0200'});

        await act(async () => {
            result.current.resetForm();
        });

        expect((document.querySelector('#firstName') as HTMLInputElement).value).toBe('Updated');
        expect((document.querySelector('#lastName') as HTMLInputElement).value).toBe('Name');
        expect((document.querySelector('#phone') as HTMLInputElement).value).toBe('+1 555 0200');
    });

    test('given a validation error, when resetForm runs, then the field errors are cleared', async () => {
        const result = renderForm();

        await type({firstName: '   ', phone: 'call me'});
        await act(async () => {
            await result.current.onSubmit();
        });
        expect(result.current.errors.firstName?.message).toBe('First name is required');
        expect(result.current.errors.phone?.message).toBe('Enter a valid phone number');

        await act(async () => {
            result.current.resetForm();
        });

        expect(result.current.errors.firstName).toBeUndefined();
        expect(result.current.errors.phone).toBeUndefined();
        expect(mockMutateAsync).not.toHaveBeenCalled();
    });

    test('given a settled success or failure, when resetForm runs, then both result alerts are cleared', async () => {
        const result = renderForm();

        await act(async () => {
            await result.current.onSubmit();
        });
        expect(result.current.isSaved).toBe(true);

        await act(async () => {
            result.current.resetForm();
        });
        expect(result.current.isSaved).toBe(false);
        expect(result.current.submitError).toBeNull();

        mockMutateAsync.mockRejectedValue(new Error('Offline'));
        await act(async () => {
            await result.current.onSubmit();
        });
        expect(result.current.submitError).toBe('Offline');

        await act(async () => {
            result.current.resetForm();
        });
        expect(result.current.submitError).toBeNull();
    });

    test('given a submit in flight, when resetForm runs, then the edit is left untouched', async () => {
        let release: (() => void) | undefined;
        mockMutateAsync.mockImplementation(() => new Promise<void>((resolve) => { release = resolve; }));

        const result = renderForm();

        await act(async () => {
            void result.current.onSubmit();
            await new Promise((resolve) => { setTimeout(resolve, 0); });
        });

        await type({firstName: 'Grace'});
        await act(async () => {
            result.current.resetForm();
        });

        expect((document.querySelector('#firstName') as HTMLInputElement).value).toBe('Grace');

        await act(async () => {
            release?.();
            await new Promise((resolve) => { setTimeout(resolve, 0); });
        });
    });
});
