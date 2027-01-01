import React from 'react';
import ArticleOutlined from '@mui/icons-material/ArticleOutlined';

import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import AccountOverviewCard from '@modules/settings/components/AccountOverviewCard';
import AccountProfileForm from '@modules/settings/components/AccountProfileForm';
import OrganizationDeletionCard from '@modules/settings/components/OrganizationDeletionCard';
import {useOrganization, useOwnedOrganization} from '@/hooks/organizations.hooks';
import {useRole} from '@/hooks/roles.hooks';
import {useVenuesByIds} from '@/hooks/venues.hooks';
import {useUser} from '@/hooks/users.hooks';
import {toLoadError} from '@utils/errors/appError';

function AccountSettingsPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const {data: profile, isLoading, isError, error, refetch} = useUser(authUser?.uid);
    const {data: organization} = useOrganization(profile?.organizationId);
    const ownedOrganization = useOwnedOrganization();
    const {data: venues} = useVenuesByIds(profile?.venueIds);
    const {data: role} = useRole(profile?.roleId);

    return (
        <SettingsPageLayout
            title='Account'
            helper='Manage your personal profile details.'
            isLoading={isLoading}
            hasError={isError || !profile}
            error={toLoadError(error, 'load-account')}
            onRetry={() => { void refetch(); }}
        >
            {profile && (
                <>
                    <AccountProfileForm user={profile} />
                    <SettingsPanel title='Account details' helper='Your account information.' Icon={ArticleOutlined}>
                        <AccountOverviewCard
                            user={profile}
                            customRoleName={role && !role.kind ? role.name : undefined}
                            organizationName={organization?.name}
                            venueNames={venues?.map((venue) => venue.name)}
                        />
                    </SettingsPanel>
                    {ownedOrganization && <OrganizationDeletionCard organization={ownedOrganization} />}
                </>
            )}
        </SettingsPageLayout>
    );
}

export default AccountSettingsPage;
