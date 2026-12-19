import React from 'react';

import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import ChangePasswordForm from '@modules/settings/components/ChangePasswordForm';
import {useUser} from '@/hooks/users.hooks';

function SecuritySettingsPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const {data: profile, isLoading, isError, refetch} = useUser(authUser?.uid);

    return (
        <SettingsPageLayout
            title='Security'
            helper='Manage your account security.'
            isLoading={isLoading}
            hasError={isError || !profile}
            onRetry={() => { void refetch(); }}
        >
            <SettingsSectionCard title='Password'>
                <ChangePasswordForm />
            </SettingsSectionCard>
        </SettingsPageLayout>
    );
}

export default SecuritySettingsPage;
