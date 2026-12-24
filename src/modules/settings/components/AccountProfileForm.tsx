import {Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {useAccountForm} from '@modules/settings/hooks/useAccountForm';
import {
    settingsActionBarSx,
    settingsActionButtonSx,
    settingsCardSx,
    settingsFieldSx,
    settingsSectionContentSx,
} from '@modules/settings/styles/Settings.styles';
import type {AccountProfileFormProps} from '@modules/settings/types';

/** Shown under the optional phone input while it carries no validation error. */
const PHONE_HELP_TEXT: string = 'Optional — used for staff contact only.';

/**
 * The editable slice of the Account surface (first name / last name / phone).
 *
 * Renders its OWN card rather than the shared `SettingsSectionCard`, because the
 * section title here must sit directly above the submit button of the form it
 * labels — the form and its heading are one unit. It reuses the shared card
 * surface and section padding, so it is visually indistinguishable from the
 * sibling sections.
 *
 * All form state lives in `useAccountForm`; this component is presentation plus
 * the submit/reset affordances. Its compact small fields and divided action bar
 * borrow the add-event dialog's geometry, but it stays inline — no modal, no
 * Cancel, no dirty gating.
 */
function AccountProfileForm({user}: AccountProfileFormProps): React.JSX.Element {
    const {register, errors, onSubmit, isPending, submitError, isSaved, resetForm} = useAccountForm(user);

    return (
        <Card sx={[settingsCardSx, {height: 'auto'}]}>
            <CardContent sx={settingsSectionContentSx}>
                <Typography component='h2' variant='h6' sx={{fontWeight: 600, mb: 2}}>
                    Profile
                </Typography>

                <Box component='form' onSubmit={onSubmit} noValidate>
                    <Stack spacing={1.5}>
                        <TextField
                            label='First name'
                            required
                            fullWidth
                            size='small'
                            autoComplete='given-name'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            {...register('firstName')}
                            error={Boolean(errors.firstName)}
                            helperText={errors.firstName?.message}
                        />

                        <TextField
                            label='Last name'
                            required
                            fullWidth
                            size='small'
                            autoComplete='family-name'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            {...register('lastName')}
                            error={Boolean(errors.lastName)}
                            helperText={errors.lastName?.message}
                        />

                        <TextField
                            label='Phone number'
                            type='tel'
                            fullWidth
                            size='small'
                            autoComplete='tel'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            {...register('phone')}
                            error={Boolean(errors.phone)}
                            helperText={errors.phone?.message ?? PHONE_HELP_TEXT}
                        />

                        {submitError && <AppBanner severity='error'>{submitError}</AppBanner>}
                        {isSaved && <AppBanner severity='success'>Profile updated.</AppBanner>}

                        <Box sx={settingsActionBarSx}>
                            <Button
                                type='button'
                                onClick={resetForm}
                                variant='outlined'
                                color='warning'
                                size='small'
                                disabled={isPending}
                                sx={settingsActionButtonSx}
                            >
                                Reset
                            </Button>
                            <Button
                                type='submit'
                                variant='outlined'
                                color='primary'
                                size='small'
                                disabled={isPending}
                                startIcon={isPending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : undefined}
                                sx={settingsActionButtonSx}
                            >
                                Save
                            </Button>
                        </Box>
                    </Stack>
                </Box>
            </CardContent>
        </Card>
    );
}

export default AccountProfileForm;
