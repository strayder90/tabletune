import React from 'react';
import {useNavigate} from 'react-router-dom';
import {Grid, Stack, useMediaQuery, useTheme} from '@mui/material';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import AccountOverviewCard from '@modules/settings/components/AccountOverviewCard';
import AccountProfileForm from '@modules/settings/components/AccountProfileForm';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useOrganization} from '@/hooks/organizations.hooks';
import {useUser} from '@/hooks/users.hooks';
import {useVenuesByIds} from '@/hooks/venues.hooks';

/**
 * Account settings — the self-service profile surface.
 *
 * Deliberately UNGATED (like its route): every operator may manage their OWN
 * profile, so there is no permission to check beyond "is signed in" — which the
 * route's `DashboardGuard` already answered.
 *
 * Two data sources feed the page: `useUser` (the profile document — the only
 * source of the editable fields, and the gate for the whole page) and the
 * display-only lookups that resolve the ids on that document into names
 * (`useOrganization`, `useVenuesByIds`). The lookups are called unconditionally
 * — hooks may not be skipped — and degrade to the shared em-dash placeholder
 * rather than blanking a page the user can still edit.
 */
function AccountSettingsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const authUser = useAppSelector(selectUser);

    const {data: profile, isLoading, isError, refetch} = useUser(authUser?.uid);
    const {data: organization} = useOrganization(profile?.organizationId);
    const {data: venues} = useVenuesByIds(profile?.venueIds);

    const organizationName: string | null | undefined = organization?.name;
    const venueNames: string[] | undefined = venues?.map((venue) => venue.name);

    const header = (
        <PageHeader
            title='Account'
            helper='Manage your personal profile details.'
            onBack={() => navigate('/admin/settings')}
            backAriaLabel='Back to settings'
            onToggleDrawer={toggleDrawer}
        />
    );

    // ── Loading state: header + spinner, nothing else ──
    if (isLoading) {
        return (
            <PageShell>
                {header}
                <LoadingSpinner />
            </PageShell>
        );
    }

    // ── Failed OR absent profile: the page has nothing to edit — retryable error ──
    if (isError || !profile) {
        return (
            <PageShell>
                {header}
                <PageScrollArea>
                    <ErrorState onRetry={() => { void refetch(); }} />
                </PageScrollArea>
            </PageShell>
        );
    }

    return (
        <PageShell>
            {header}

            {/* Scrollable content — centred reading column */}
            <PageScrollArea>
                <Grid container sx={{justifyContent: 'center', mt: 2}}>
                    <Grid size={{xs: 12, sm: 10, md: 8, lg: 6}}>
                        <Stack spacing={2}>
                            <AccountProfileForm user={profile} />

                            <SettingsSectionCard title='Account details'>
                                <AccountOverviewCard
                                    user={profile}
                                    organizationName={organizationName}
                                    venueNames={venueNames}
                                />
                            </SettingsSectionCard>
                        </Stack>
                    </Grid>
                </Grid>
            </PageScrollArea>

            {isMobile && (
                <MobileBottomNav
                    value={mobileSection}
                    isMenuActive={isDrawerOpen}
                    onChange={(section) => {
                        if (section === 'menu') {
                            toggleDrawer();
                        } else if (section === 'overview') {
                            setMobileSection(section);
                            closeDrawer();
                            navigate('/dashboard');
                        } else if (section === 'events') {
                            setMobileSection(section);
                            closeDrawer();
                            navigate('/operations/events');
                        } else if (section === 'reservations') {
                            setMobileSection(section);
                            closeDrawer();
                            navigate('/operations/reservations');
                        }
                    }}
                />
            )}
        </PageShell>
    );
}

export default AccountSettingsPage;
