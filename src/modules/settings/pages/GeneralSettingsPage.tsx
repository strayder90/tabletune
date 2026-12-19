import React from 'react';
import {Stack, Typography} from '@mui/material';

import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import GeneralPreferencesForm from '@modules/settings/components/GeneralPreferencesForm';
import {useUser} from '@/hooks/users.hooks';

function GeneralSettingsPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const {data: profile, isLoading, isError, refetch} = useUser(authUser?.uid);

    return (
        <SettingsPageLayout
            title='General'
            helper='Set your preferences for the app.'
            isLoading={isLoading}
            hasError={isError || !profile}
            onRetry={() => { void refetch(); }}
        >
            {profile && (
                <SettingsSectionCard title='Preferences'>
                    <Stack spacing={1.5}>
                        <GeneralPreferencesForm user={profile} />
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>
                            Saved to your profile. They aren&apos;t applied across the app yet.
                        </Typography>
                    </Stack>
                </SettingsSectionCard>
            )}
        </SettingsPageLayout>
    );
}

export default GeneralSettingsPage;
