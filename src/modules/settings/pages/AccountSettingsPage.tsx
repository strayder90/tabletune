import React from 'react';

import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import AccountOverviewCard from '@modules/settings/components/AccountOverviewCard';
import AccountProfileForm from '@modules/settings/components/AccountProfileForm';
import {useOrganization} from '@/hooks/organizations.hooks';
import {useRole} from '@/hooks/roles.hooks';
import {useVenuesByIds} from '@/hooks/venues.hooks';
import {useUser} from '@/hooks/users.hooks';

function AccountSettingsPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const {data: profile, isLoading, isError, refetch} = useUser(authUser?.uid);
    const {data: organization} = useOrganization(profile?.organizationId);
    const {data: venues} = useVenuesByIds(profile?.venueIds);
    const {data: role} = useRole(profile?.roleId);

    return (
        <SettingsPageLayout
            title='Account'
            helper='Manage your personal profile details.'
            isLoading={isLoading}
            hasError={isError || !profile}
            onRetry={() => { void refetch(); }}
        >
            {profile && (
                <>
                    <AccountProfileForm user={profile} />
                    <SettingsSectionCard title='Account details'>
                        <AccountOverviewCard
                            user={profile}
                            customRoleName={role && !role.kind ? role.name : undefined}
                            organizationName={organization?.name}
                            venueNames={venues?.map((venue) => venue.name)}
                        />
                    </SettingsSectionCard>
                </>
            )}
        </SettingsPageLayout>
    );
}

export default AccountSettingsPage;
