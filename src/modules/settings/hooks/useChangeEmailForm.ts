import {useEffect, useMemo, useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {useChangeEmail} from '@/hooks/account.hooks';
import {useUpdateUser} from '@/hooks/users.hooks';
import {zodResolver} from '@/utils/zodResolver';
import {changeEmailSchemaFor} from '@modules/settings/forms/changeEmailSchema';
import type {ChangeEmailFormValues} from '@modules/settings/forms/changeEmailSchema';
import {mapAuthErrorToField} from '@modules/settings/utils/authErrorMapping';
import {EMAIL_MIRROR_ERROR_MESSAGE} from '@modules/settings/utils/submitErrorMessage';
import type {ChangeEmailFormState, EmailMirrorStatus} from '@modules/settings/types';
import type {AppUser} from '@/types/firestore';

/**
 * React Hook Form wiring for the change-email surface.
 *
 * An email change is TWO writes: Firebase Auth first (`useChangeEmail`, which
 * re-authenticates and updates the credential) and then the matching
 * `AppUser.email` mirror on the user document. They must not run in parallel —
 * mirroring an address Auth refused would leave the profile claiming an address
 * the credential does not have — so the mirror runs from an effect gated on the
 * auth mutation having SETTLED successfully.
 *
 * `mirrorStatus` records that second write's lifecycle explicitly: `isSaved` is
 * derived only from a settled `'done'`, never from "nothing is pending", so the
 * render between the Auth settle and the mirror dispatch cannot report success.
 *
 * `mirroredEmailRef` is armed ONLY in the mirror's `onSuccess`, so a failed
 * mirror can always be retried for the same address (at most one SUCCESSFUL
 * write per address); `inFlightRef` rejects a double submit in the same tick.
 */
export function useChangeEmailForm(user: AppUser): ChangeEmailFormState {
    const {changeEmail, isPending: isAuthPending, error: authError, reset: resetAuthError} = useChangeEmail();
    const {mutate, isPending: isMirrorPending} = useUpdateUser();

    const [submitted, setSubmitted] = useState(false);
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);
    const [mirrorStatus, setMirrorStatus] = useState<EmailMirrorStatus>('idle');
    const [mirrorError, setMirrorError] = useState<string | null>(null);
    const [submitAttempt, setSubmitAttempt] = useState(0);

    const mirroredEmailRef = useRef<string | null>(null);
    const inFlightRef = useRef(false);
    const mutateRef = useRef(mutate);

    // The schema rejects the address already on the account (F4): re-entering it
    // would run the two-write flow for nothing.
    const resolverSchema = useMemo(() => changeEmailSchemaFor(user.email), [user.email]);

    // TanStack Query returns a fresh mutation result on every render, so the
    // mirror effect reaches `mutate` through a ref instead of taking it as a
    // dependency (which would re-run the effect on every render).
    useEffect(() => {
        mutateRef.current = mutate;
    }, [mutate]);

    const {
        register,
        handleSubmit,
        formState: {errors},
    } = useForm<ChangeEmailFormValues>({
        resolver: zodResolver(resolverSchema),
        defaultValues: {
            newEmail: '',
            currentPassword: '',
        },
    });

    const onSubmit = handleSubmit(async (values: ChangeEmailFormValues): Promise<void> => {
        if (inFlightRef.current) {
            return;
        }

        inFlightRef.current = true;

        try {
            resetAuthError();
            setMirrorError(null);
            setMirrorStatus('idle');
            setPendingEmail(values.newEmail);
            setSubmitted(true);
            // A fresh attempt must re-run the mirror effect even when the address
            // is unchanged (e.g. retrying after a failed mirror write).
            setSubmitAttempt((attempt) => attempt + 1);

            await changeEmail(values.currentPassword, values.newEmail);
        } finally {
            inFlightRef.current = false;
        }
    });

    useEffect(() => {
        if (!submitted || isAuthPending || authError !== null || pendingEmail === null) {
            return;
        }

        if (mirroredEmailRef.current === pendingEmail) {
            // This address was already mirrored successfully — do not write it again.
            setMirrorStatus('done');

            return;
        }

        // Nothing is armed before the write: the guard is set in `onSuccess`, so
        // a rejected mirror can always be retried for the same address. `mutate`
        // (not `mutateAsync`) keeps the failure in `onError`, so a rejected
        // mirror write can never become an unhandled rejection.
        setMirrorStatus('pending');

        mutateRef.current(
            {userId: user.id, data: {email: pendingEmail, updatedBy: user.id}},
            {
                onSuccess: () => {
                    mirroredEmailRef.current = pendingEmail;
                    setMirrorStatus('done');
                },
                onError: () => {
                    mirroredEmailRef.current = null;
                    setMirrorError(EMAIL_MIRROR_ERROR_MESSAGE);
                    setMirrorStatus('error');
                },
            }
        );
    }, [submitted, isAuthPending, authError, pendingEmail, submitAttempt, user.id]);

    const authFieldError = authError ? mapAuthErrorToField(authError) : null;
    const isSaved: boolean =
        submitted && !isAuthPending && !isMirrorPending && authError === null && mirrorStatus === 'done';

    return {
        register,
        handleSubmit,
        errors,
        onSubmit,
        isPending: isAuthPending || isMirrorPending,
        submitError: mirrorError ?? (authFieldError?.field === null ? authFieldError.message : null),
        isSaved,
        authFieldError,
    };
}
