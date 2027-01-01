import {useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {useUpdateUser} from '@/hooks/users.hooks';
import {zodResolver} from '@/utils/zodResolver';
import {accountFormSchema} from '@modules/settings/forms/accountSchema';
import type {AccountFormValues} from '@modules/settings/forms/accountSchema';
import type {AccountFormState} from '@modules/settings/types';
import type {AppUser} from '@/types/firestore';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

const PHONE_PATTERN = /^\+?[\d\s()-]+$/;
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

/**
 * Contact numbers are stored, never enforced. Blank, whitespace-only and
 * malformed input becomes `null`; plausible values keep their trimmed notation.
 */
function normalizedPhone(value: string | undefined): string | null {
    const phone = value?.trim() ?? '';

    if (!phone || !PHONE_PATTERN.test(phone)) {
        return null;
    }

    const digitCount = phone.replace(/\D/g, '').length;

    return digitCount >= MIN_PHONE_DIGITS && digitCount <= MAX_PHONE_DIGITS ? phone : null;
}

/**
 * React Hook Form wiring for the Account/Profile surface.
 *
 * The profile document is the source of truth for the initial values, and the
 * submit payload is built field-by-field (never a spread of the form values):
 * only `firstName`, `lastName`, `phoneNumber` and the `updatedBy` stamp ever reach
 * the user document, so a form-shape change can never widen a write. The form
 * field is still named `phone`; its value is normalized to `phoneNumber` at submit.
 * Seeds read only the canonical nullable field. Guards against an absent value
 * (`?? ''`) ensure a partial profile doc can never flip an input from
 * uncontrolled to controlled.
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
    const [submitError, setSubmitError] = useState<ShownError | null>(null);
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
            phone: user.phoneNumber ?? '',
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
                    phoneNumber: normalizedPhone(values.phone),
                    updatedBy: user.id,
                },
            });

            setIsSaved(true);
        } catch (cause: unknown) {
            setSubmitError(toShownError(cause, 'save-profile'));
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
            phone: user.phoneNumber ?? '',
        });
        setSubmitError(null);
        setIsSaved(false);
    };

    return {register, handleSubmit, errors, onSubmit, isPending, submitError, isSaved, resetForm};
}
