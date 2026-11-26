import {Alert, Box, Button, CircularProgress, MenuItem, Stack, TextField} from '@mui/material';
import {Controller} from 'react-hook-form';

import {CURRENCY_OPTIONS, DATE_FORMAT_OPTIONS, TIMEZONE_OPTIONS} from '@modules/settings/constants/preferencesOptions';
import {useGeneralPreferencesForm} from '@modules/settings/hooks/useGeneralPreferencesForm';
import {settingsActionBarSx, settingsActionButtonSx, settingsFieldSx} from '@modules/settings/styles/Settings.styles';
import type {GeneralPreferencesFormProps} from '@modules/settings/types';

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
                <Controller
                    name='timezone'
                    control={control}
                    render={({field}) => (
                        <TextField
                            label='Timezone'
                            select
                            fullWidth
                            size='small'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            error={Boolean(errors.timezone)}
                            helperText={errors.timezone?.message}
                            {...field}
                        >
                            {TIMEZONE_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                />

                <Controller
                    name='currency'
                    control={control}
                    render={({field}) => (
                        <TextField
                            label='Currency'
                            select
                            fullWidth
                            size='small'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            error={Boolean(errors.currency)}
                            helperText={errors.currency?.message}
                            {...field}
                        >
                            {CURRENCY_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                />

                <Controller
                    name='dateFormat'
                    control={control}
                    render={({field}) => (
                        <TextField
                            label='Date format'
                            select
                            fullWidth
                            size='small'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            error={Boolean(errors.dateFormat)}
                            helperText={errors.dateFormat?.message}
                            {...field}
                        >
                            {DATE_FORMAT_OPTIONS.map((option) => (
                                <MenuItem key={option.value} value={option.value}>
                                    {option.label}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                />

                {submitError && <Alert severity='error'>{submitError}</Alert>}
                {isSaved && <Alert severity='success'>Preferences saved.</Alert>}

                <Box sx={settingsActionBarSx}>
                    <Button
                        type='submit'
                        variant='outlined'
                        color='primary'
                        size='small'
                        disabled={isPending}
                        startIcon={isPending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : undefined}
                        sx={settingsActionButtonSx}
                    >
                        Save preferences
                    </Button>
                </Box>
            </Stack>
        </Box>
    );
}

export default GeneralPreferencesForm;
