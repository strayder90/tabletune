import React from 'react';
import {Stack, Typography} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import LanguageOutlined from '@mui/icons-material/LanguageOutlined';

import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import GeneralPreferencesForm from '@modules/settings/components/GeneralPreferencesForm';
import {tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import {useUser} from '@/hooks/users.hooks';
import {toLoadError} from '@utils/errors/appError';

function GeneralSettingsPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const {data: profile, isLoading, isError, error, refetch} = useUser(authUser?.uid);

    return (
        <SettingsPageLayout
            title='General'
            helper='Set your preferences for the app.'
            isLoading={isLoading}
            hasError={isError || !profile}
            error={toLoadError(error, 'load-account')}
            onRetry={() => { void refetch(); }}
        >
            {profile && (
                <SettingsPanel title='Preferences' helper='Manage your app preferences.' Icon={LanguageOutlined}>
                    <Stack spacing={1.5}>
                        <GeneralPreferencesForm user={profile} />
                        <Typography variant='body2' sx={[tintedTextSx, {display: 'flex', alignItems: 'flex-start', gap: 1}]}>
                            <InfoOutlined aria-hidden sx={{fontSize: 20}} />
                            Saved to your profile. They aren&apos;t applied across the app yet.
                        </Typography>
                    </Stack>
                </SettingsPanel>
            )}
        </SettingsPageLayout>
    );
}

export default GeneralSettingsPage;
