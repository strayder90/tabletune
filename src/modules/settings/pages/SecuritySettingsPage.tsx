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
import ChangeEmailForm from '@modules/settings/components/ChangeEmailForm';
import ChangePasswordForm from '@modules/settings/components/ChangePasswordForm';
import PasswordResetSection from '@modules/settings/components/PasswordResetSection';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useUser} from '@/hooks/users.hooks';

/**
 * Security settings — password, email address and password reset.
 *
 * Ungated like its route: every operator manages their OWN credentials. The
 * profile read gates the page because two of the three sections cannot work
 * without it — the email change needs the profile for the `updatedBy` stamp and
 * the Firestore mirror, and the reset link goes to the account address. Gating
 * once, here, keeps the sections themselves free of load/error states.
 */
function SecuritySettingsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const authUser = useAppSelector(selectUser);

    const {data: profile, isLoading, isError, refetch} = useUser(authUser?.uid);

    const header = (
        <PageHeader
            title='Security'
            helper='Update your password and email address.'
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

    // ── Failed OR absent profile: no section can render honestly — retryable error ──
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
                            <SettingsSectionCard title='Password'>
                                <ChangePasswordForm />
                            </SettingsSectionCard>

                            <SettingsSectionCard title='Email address'>
                                <ChangeEmailForm user={profile} />
                            </SettingsSectionCard>

                            <SettingsSectionCard title='Password reset'>
                                <PasswordResetSection email={profile.email} />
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

export default SecuritySettingsPage;
