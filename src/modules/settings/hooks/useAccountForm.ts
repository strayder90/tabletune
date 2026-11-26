import {useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {useUpdateUser} from '@/hooks/users.hooks';
import {zodResolver} from '@/utils/zodResolver';
import {accountFormSchema} from '@modules/settings/forms/accountSchema';
import type {AccountFormValues} from '@modules/settings/forms/accountSchema';
import {toProfileWriteErrorMessage} from '@modules/settings/utils/submitErrorMessage';
import type {AccountFormState} from '@modules/settings/types';
import type {AppUser} from '@/types/firestore';

/**
 * React Hook Form wiring for the Account/Profile surface.
 *
 * The profile document is the source of truth for the initial values, and the
 * submit payload is built field-by-field (never a spread of the form values):
 * only `firstName`, `lastName`, `phoneNumber` and the `updatedBy` stamp ever reach
 * the user document, so a form-shape change can never widen a write. The form
 * field is still named `phone`; its value is mapped to `phoneNumber` at submit.
 * Legacy `phone` is read as a seed fallback (never written) and left untouched.
 * Seeds are guarded against an absent value (`?? ''`) so a partial profile doc
 * can never flip an input from uncontrolled to controlled.
 *
 * The write goes through `useUpdateUser()` (`mutateAsync`), which REJECTS on
 * failure — the failure is mapped to a uid-free message in `submitError` and the
 * form renders it at form level, while `isSaved` marks a settled success.
 * `isSaved` is cleared at the start of every submit, and `inFlightRef` rejects a
 * second submit that fires before the disabled button re-renders. `resetForm`
 * shares that guard and only restores local values — it never reaches the write.
 */
export function useAccountForm(user: AppUser): AccountFormState {
    const {mutateAsync, isPending} = useUpdateUser();
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [isSaved, setIsSaved] = useState(false);
    const inFlightRef = useRef(false);

    const {
        register,
        handleSubmit,
        reset,
        formState: {errors},
    } = useForm<AccountFormValues>({
        resolver: zodResolver(accountFormSchema),
        defaultValues: {
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            phone: user.phoneNumber ?? user.phone ?? '',
        },
    });

    const onSubmit = handleSubmit(async (values: AccountFormValues): Promise<void> => {
        if (inFlightRef.current) {
            return;
        }

        inFlightRef.current = true;
        setIsSaved(false);
        setSubmitError(null);

        try {
            await mutateAsync({
                userId: user.id,
                data: {
                    firstName: values.firstName,
                    lastName: values.lastName,
                    phoneNumber: values.phone,
                    updatedBy: user.id,
                },
            });

            setIsSaved(true);
        } catch (cause: unknown) {
            setSubmitError(toProfileWriteErrorMessage(cause));
        } finally {
            inFlightRef.current = false;
        }
    });

    /** Local-only reset — restores the seeded profile and clears validation/results, never writes. */
    const resetForm = (): void => {
        if (inFlightRef.current) {
            return;
        }

        reset({
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            phone: user.phoneNumber ?? user.phone ?? '',
        });
        setSubmitError(null);
        setIsSaved(false);
    };

    return {register, handleSubmit, errors, onSubmit, isPending, submitError, isSaved, resetForm};
}
