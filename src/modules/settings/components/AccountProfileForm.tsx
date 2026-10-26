import {Alert, Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography} from '@mui/material';

import {useAccountForm} from '@modules/settings/hooks/useAccountForm';
import {settingsCardSx, settingsFieldSx, settingsSectionContentSx} from '@modules/settings/styles/Settings.styles';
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
 * the submit/reset affordances.
 */
function AccountProfileForm({user}: AccountProfileFormProps): React.JSX.Element {
    const {register, errors, onSubmit, isPending, submitError, isSaved} = useAccountForm(user);

    return (
        <Card sx={[settingsCardSx, {height: 'auto'}]}>
            <CardContent sx={settingsSectionContentSx}>
                <Typography component='h2' variant='h6' sx={{fontWeight: 600, mb: 2}}>
                    Profile
                </Typography>

                <Box component='form' onSubmit={onSubmit} noValidate>
                    <Stack spacing={2}>
                        <TextField
                            label='First name'
                            required
                            fullWidth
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
                            autoComplete='tel'
                            disabled={isPending}
                            sx={(theme) => settingsFieldSx(theme)}
                            {...register('phone')}
                            error={Boolean(errors.phone)}
                            helperText={errors.phone?.message ?? PHONE_HELP_TEXT}
                        />

                        {submitError && <Alert severity='error'>{submitError}</Alert>}
                        {isSaved && <Alert severity='success'>Profile updated.</Alert>}

                        <Box sx={{display: 'flex', flexDirection: {xs: 'column', sm: 'row'}, justifyContent: 'flex-end'}}>
                            <Button
                                type='submit'
                                variant='contained'
                                disabled={isPending}
                                startIcon={isPending ? <CircularProgress size={18} sx={{color: 'inherit'}} /> : undefined}
                                sx={{minHeight: 44}}
                            >
                                Save changes
                            </Button>
                        </Box>
                    </Stack>
                </Box>
            </CardContent>
        </Card>
    );
}

export default AccountProfileForm;
