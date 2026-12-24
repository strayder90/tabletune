import {Box, Grid, Stack} from '@mui/material';
import {PersonOutlined, PhoneOutlined} from '@mui/icons-material';

import FormField from '@modules/app/components/FormField';
import SettingsFormActions from '@modules/settings/components/SettingsFormActions';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {useAccountForm} from '@modules/settings/hooks/useAccountForm';
import type {AccountProfileFormProps} from '@modules/settings/types';

/** Shown under the optional phone input while it carries no validation error. */
const PHONE_HELP_TEXT: string = 'Optional — used for staff contact only.';

/** The editable slice of the Account surface: first name, last name and phone. Form state lives in `useAccountForm`. */
function AccountProfileForm({user}: AccountProfileFormProps): React.JSX.Element {
    const {register, errors, onSubmit, isPending, submitError, isSaved, resetForm} = useAccountForm(user);

    return (
        <SettingsSectionCard title='Profile'>
            <Box component='form' onSubmit={onSubmit} noValidate>
                <Stack spacing={1.5}>
                    <Grid container spacing={1.5}>
                        <Grid size={{xs: 6}}>
                            <FormField
                                label='First name'
                                Icon={PersonOutlined}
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
        </SettingsSectionCard>
    );
}

export default AccountProfileForm;
