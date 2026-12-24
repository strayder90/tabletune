import {Box, MenuItem, Stack} from '@mui/material';
import {CalendarMonthOutlined, PaymentsOutlined, PublicOutlined} from '@mui/icons-material';
import {Controller} from 'react-hook-form';

import FormField from '@modules/app/components/FormField';
import SettingsFormActions from '@modules/settings/components/SettingsFormActions';
import {CURRENCY_OPTIONS, DATE_FORMAT_OPTIONS, TIMEZONE_OPTIONS} from '@modules/settings/constants/preferencesOptions';
import {useGeneralPreferencesForm} from '@modules/settings/hooks/useGeneralPreferencesForm';
import type {GeneralPreferencesFormProps} from '@modules/settings/types';

const PREFERENCE_FIELDS = [
    {name: 'timezone', label: 'Timezone', Icon: PublicOutlined, options: TIMEZONE_OPTIONS},
    {name: 'currency', label: 'Currency', Icon: PaymentsOutlined, options: CURRENCY_OPTIONS},
    {name: 'dateFormat', label: 'Date format', Icon: CalendarMonthOutlined, options: DATE_FORMAT_OPTIONS},
] as const;

/**
 * General/Preferences surface (rendered inside a `SettingsSectionCard`).
 *
 * Three allow-list selects — timezone, currency and date format — with no
 * free-text input anywhere: every persisted value is a member of the option
 * arrays the schema is derived from, so an unknown value can never be stored.
 *
 * The selects are MUI `Select`s (controlled components), so they are wired
 * through React Hook Form's `Controller` — the project's pattern for RHF +
 * `TextField select` — rather than through `register`'s uncontrolled ref.
 *
 * The language control is deliberately absent: there is no i18n layer, and a
 * control that persists nothing would be a lie (see `docs/settingsProgress.md`).
 */
function GeneralPreferencesForm({user}: GeneralPreferencesFormProps): React.JSX.Element {
    const {control, errors, onSubmit, isPending, submitError, isSaved} =
        useGeneralPreferencesForm(user);

    return (
        <Box component='form' onSubmit={onSubmit} noValidate>
            <Stack spacing={1.5}>
                {PREFERENCE_FIELDS.map(({name, label, Icon, options}) => (
                    <Controller
                        key={name}
                        name={name}
                        control={control}
                        render={({field}) => (
                            <FormField
                                select
                                label={label}
                                Icon={Icon}
                                disabled={isPending}
                                error={Boolean(errors[name])}
                                helperText={errors[name]?.message}
                                {...field}
                            >
                                {options.map((option) => (
                                    <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
                                ))}
                            </FormField>
                        )}
                    />
                ))}

                <SettingsFormActions
                    pending={isPending}
                    error={submitError}
                    saved={isSaved}
                    successMessage='Preferences saved.'
                    submitLabel='Save preferences'
                />
            </Stack>
        </Box>
    );
}

export default GeneralPreferencesForm;
