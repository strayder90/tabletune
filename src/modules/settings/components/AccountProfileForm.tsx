import {Box, Grid, Stack} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';

import FormField from '@modules/app/components/FormField';
import SettingsFormActions from '@modules/settings/components/SettingsFormActions';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {useAccountForm} from '@modules/settings/hooks/useAccountForm';
import {panelFormSx} from '@modules/settings/styles/GradientPanel.styles';
import type {AccountProfileFormProps} from '@modules/settings/types';

/** Shown under the optional phone input while it carries no validation error. */
const PHONE_HELP_TEXT = (
    <>
        <InfoOutlined aria-hidden sx={{fontSize: 16, mr: 0.75, verticalAlign: 'text-bottom'}} />
        Optional — used for staff contact only.
    </>
);

/** The editable slice of the Account surface: first name, last name and phone. Form state lives in `useAccountForm`. */
function AccountProfileForm({user}: AccountProfileFormProps): React.JSX.Element {
    const {register, errors, onSubmit, isPending, submitError, isSaved, resetForm} = useAccountForm(user);

    return (
        <SettingsPanel title='Profile' helper='Manage your personal information.' Icon={PersonOutlined}>
            <Box component='form' onSubmit={onSubmit} noValidate sx={panelFormSx}>
                <Stack spacing={1.5}>
                    <Grid container spacing={1.5}>
                        <Grid size={{xs: 6}}>
                            <FormField
                                label='First name'
                                Icon={PersonOutlined}
                                iconColor='primary.main'
                                required
                                autoComplete='given-name'
                                disabled={isPending}
                                {...register('firstName')}
                                error={Boolean(errors.firstName)}
                                helperText={errors.firstName?.message}
                            />
                        </Grid>
                        <Grid size={{xs: 6}}>
                            <FormField
                                label='Last name'
                                Icon={PersonOutlined}
                                iconColor='primary.main'
                                required
                                autoComplete='family-name'
                                disabled={isPending}
                                {...register('lastName')}
                                error={Boolean(errors.lastName)}
                                helperText={errors.lastName?.message}
                            />
                        </Grid>
                    </Grid>

                    <FormField
                        label='Phone number'
                        Icon={PhoneOutlined}
                        iconColor='primary.main'
                        type='tel'
                        autoComplete='tel'
                        disabled={isPending}
                        {...register('phone')}
                        error={Boolean(errors.phone)}
                        helperText={errors.phone?.message ?? PHONE_HELP_TEXT}
                    />

                    <SettingsFormActions
                        pending={isPending}
                        error={submitError}
                        saved={isSaved}
                        successMessage='Profile updated.'
                        submitLabel='Save'
                        onReset={resetForm}
                    />
                </Stack>
            </Box>
        </SettingsPanel>
    );
}

export default AccountProfileForm;
