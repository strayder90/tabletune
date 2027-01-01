import {useEffect, useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {useChangePassword} from '@/hooks/account.hooks';
import {zodResolver} from '@/utils/zodResolver';
import {changePasswordSchema} from '@modules/settings/forms/changePasswordSchema';
import type {ChangePasswordFormValues} from '@modules/settings/forms/changePasswordSchema';
import {mapAuthErrorToField} from '@modules/settings/utils/authErrorMapping';
import type {ChangePasswordFormState} from '@modules/settings/types';
import {toShownError} from '@utils/errors/appError';

/**
 * React Hook Form wiring for the change-password surface.
 *
 * A re-authentication + `updatePassword` pair is not idempotent to run twice, so
 * `inFlightRef` rejects a second submit that fires before React has re-rendered
 * the disabled button (Enter + click in the same tick).
 *
 * The auth hook never rejects — it STORES a mapped error — so success is derived
 * from that stored error plus the settled state. On success the three password
 * inputs are `reset()`, and `isSaved` is cleared the moment the user types
 * again (`isDirty`), so a retained, now-invalid password can never sit under a
 * stale success banner and be re-sent later.
 */
export function useChangePasswordForm(): ChangePasswordFormState {
    const {changePassword, isPending, error, reset: resetAuthError} = useChangePassword();
    const [submitted, setSubmitted] = useState(false);
    const inFlightRef = useRef(false);

    const {
        register,
        handleSubmit,
        reset: resetForm,
        formState: {errors, isDirty},
    } = useForm<ChangePasswordFormValues>({
        resolver: zodResolver(changePasswordSchema),
        defaultValues: {
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        },
    });

    const onSubmit = handleSubmit(async (values: ChangePasswordFormValues): Promise<void> => {
        if (inFlightRef.current) {
            return;
        }

        inFlightRef.current = true;

        try {
            // Clear the previous failure BEFORE the new attempt so a stale message
            // can never sit next to a freshly submitted form.
            resetAuthError();
            setSubmitted(true);

            await changePassword(values.currentPassword, values.newPassword);
        } finally {
            inFlightRef.current = false;
        }
    });

    // On success, drop the typed passwords: they are now the CURRENT password a
    // second submit would re-authenticate with, and Firestore/Auth never need
    // them again. `resetForm` also clears `isDirty`, which keeps `isSaved` true
    // until the user edits a field again.
    useEffect(() => {
        if (submitted && !isPending && error === null) {
            resetForm();
        }
    }, [submitted, isPending, error, resetForm]);

    /** Empties the three inputs and drops every message. Ignored while a change is running. */
    const clearForm = (): void => {
        if (inFlightRef.current) {
            return;
        }

        resetForm();
        resetAuthError();
        setSubmitted(false);
    };

    const authFieldError = error ? mapAuthErrorToField(error) : null;
    const isSaved: boolean = submitted && !isPending && error === null && !isDirty;

    return {
        register,
        handleSubmit,
        errors,
        onSubmit,
        isPending,
        submitError: authFieldError?.field === null ? toShownError(error, 'change-password') : null,
        isSaved,
        authFieldError,
        clearForm,
    };
}
