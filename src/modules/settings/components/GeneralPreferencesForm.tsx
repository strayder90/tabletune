import {Box, Stack} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import {Controller} from 'react-hook-form';

import PreferenceSelect from '@modules/settings/components/PreferenceSelect';
import SettingsFormActions from '@modules/settings/components/SettingsFormActions';
import TimezonePreference from '@modules/settings/components/TimezonePreference';
import {CURRENCY_OPTIONS, DATE_FORMAT_OPTIONS} from '@modules/settings/constants/preferencesOptions';
import {useGeneralPreferencesForm} from '@modules/settings/hooks/useGeneralPreferencesForm';
import {panelFormSx} from '@modules/settings/styles/GradientPanel.styles';
import type {GeneralPreferencesFormProps} from '@modules/settings/types';

const SELECT_FIELDS = [
    {name: 'currency', label: 'Currency', Icon: PaymentsOutlined, options: CURRENCY_OPTIONS},
    {name: 'dateFormat', label: 'Date format', Icon: CalendarMonthOutlined, options: DATE_FORMAT_OPTIONS},
] as const;

/**
 * General/Preferences surface (rendered inside a `SettingsPanel`).
 *
 * Timezone is a searchable list; currency and date format are selects. All three
 * accept only values from their list, so an unknown value can never be stored.
 *
 * They are controlled MUI components, so they are wired through React Hook
 * Form's `Controller` rather than through `register`'s uncontrolled ref.
 *
 * The language control is deliberately absent: there is no i18n layer, and a
 * control that persists nothing would be a lie (see `docs/settingsProgress.md`).
 */
function GeneralPreferencesForm({user}: GeneralPreferencesFormProps): React.JSX.Element {
    const {control, errors, onSubmit, isPending, submitError, isSaved, resetToDefaults} =
        useGeneralPreferencesForm(user);

    return (
        <Box component='form' onSubmit={onSubmit} noValidate sx={panelFormSx}>
            <Stack spacing={1.5}>
                <Controller
                    name='timezone'
                    control={control}
                    render={({field}) => (
                        <TimezonePreference
                            value={field.value}
                            onChange={field.onChange}
                            disabled={isPending}
                            errorMessage={errors.timezone?.message}
                        />
                    )}
                />
                {SELECT_FIELDS.map(({name, label, Icon, options}) => (
                    <Controller
                        key={name}
                        name={name}
                        control={control}
                        render={({field}) => (
                            <PreferenceSelect
                                label={label}
                                Icon={Icon}
                                iconColor='primary.main'
                                disabled={isPending}
                                error={Boolean(errors[name])}
                                helperText={errors[name]?.message}
                                options={options}
                                {...field}
                            />
                        )}
                    />
                ))}

                <SettingsFormActions
                    pending={isPending}
                    error={submitError}
                    saved={isSaved}
                    successMessage='Preferences saved.'
                    submitLabel='Save preferences'
                    onReset={resetToDefaults}
                    divided={false}
                />
            </Stack>
        </Box>
    );
}

export default GeneralPreferencesForm;
