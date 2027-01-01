import {useRef, useState} from 'react';
import {useForm} from 'react-hook-form';

import {useUpdateUser} from '@/hooks/users.hooks';
import {zodResolver} from '@/utils/zodResolver';
import {DEFAULT_USER_PREFERENCES} from '@modules/settings/constants/preferencesOptions';
import {generalPreferencesSchema} from '@modules/settings/forms/generalPreferencesSchema';
import type {GeneralPreferencesFormValues} from '@modules/settings/forms/generalPreferencesSchema';
import {resolveUserPreferences} from '@modules/settings/utils/resolveUserPreferences';
import type {GeneralPreferencesFormState} from '@modules/settings/types';
import type {AppUser} from '@/types/firestore';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';

/**
 * React Hook Form wiring for the General/Preferences surface.
 *
 * Defaults come from `resolveUserPreferences`, so a profile with absent (or
 * unrecognised) stored preferences renders the documented fallbacks instead of
 * a blank select — and never breaks rendering.
 *
 * The payload is rebuilt field-by-field as
 * `{preferences: {timezone, currency, dateFormat}, updatedBy}`: preferences go
 * ONLY to the user document (server state), never to the Redux auth slice, and
 * the `preferences` object is never a spread of the form values.
 *
 * A rejected write is mapped to a uid-free message (the service message embeds
 * the user id), and `inFlightRef` rejects a second submit in the same tick.
 *
 * `control` is exposed for the three MUI `Select`s, which are controlled
 * components and are wired through `Controller` (the project's select pattern).
 */
export function useGeneralPreferencesForm(user: AppUser): GeneralPreferencesFormState {
    const {mutateAsync, isPending} = useUpdateUser();
    const [submitError, setSubmitError] = useState<ShownError | null>(null);
    const [isSaved, setIsSaved] = useState(false);
    const inFlightRef = useRef(false);

    const {
        register,
        control,
        handleSubmit,
        reset,
        formState: {errors},
    } = useForm<GeneralPreferencesFormValues>({
        resolver: zodResolver(generalPreferencesSchema),
        defaultValues: resolveUserPreferences(user.preferences),
    });

    const onSubmit = handleSubmit(async (values: GeneralPreferencesFormValues): Promise<void> => {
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
                    preferences: {
                        timezone: values.timezone,
                        currency: values.currency,
                        dateFormat: values.dateFormat,
                    },
                    updatedBy: user.id,
                },
            });

            setIsSaved(true);
        } catch (cause: unknown) {
            setSubmitError(toShownError(cause, 'save-preferences'));
        } finally {
            inFlightRef.current = false;
        }
    });

    /** Selects the default preferences; they are stored on the next save. */
    const resetToDefaults = (): void => {
        if (inFlightRef.current) {
            return;
        }

        reset(DEFAULT_USER_PREFERENCES);
        setSubmitError(null);
        setIsSaved(false);
    };

    return {register, handleSubmit, errors, onSubmit, isPending, submitError, isSaved, control, resetToDefaults};
}
