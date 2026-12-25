import React from 'react';
import LockOutlined from '@mui/icons-material/LockOutlined';

import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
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
            <SettingsPanel title='Password' helper='Keep your account secure by updating your password.' Icon={LockOutlined}>
                <ChangePasswordForm />
            </SettingsPanel>
        </SettingsPageLayout>
    );
}

export default SecuritySettingsPage;
