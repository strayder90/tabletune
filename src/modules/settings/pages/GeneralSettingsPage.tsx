import React from 'react';
import {useNavigate} from 'react-router-dom';
import {Grid, Stack, Typography, useMediaQuery, useTheme} from '@mui/material';

import ErrorState from '@modules/app/components/ErrorState';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import GeneralPreferencesForm from '@modules/settings/components/GeneralPreferencesForm';
import SettingsSectionCard from '@modules/settings/components/SettingsSectionCard';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useUser} from '@/hooks/users.hooks';

/**
 * Honest scope note for the stored-only preferences.
 *
 * The MVP persists timezone / currency / date format but applies none of them
 * globally (no formatting or timezone layer exists yet), so the page says so
 * rather than implying an effect the app does not deliver — see
 * `docs/settingsProgress.md` §6. The language control is omitted entirely for
 * the same reason (there is no i18n layer).
 */
const STORED_ONLY_CAPTION: string = "Saved to your profile. They aren't applied across the app yet.";

/**
 * General settings — the stored-only preferences surface.
 *
 * Ungated like its route (every operator sets their own preferences). The
 * profile read gates the page: `GeneralPreferencesForm` seeds its selects from
 * the stored preferences and needs the profile for the `updatedBy` stamp.
 */
function GeneralSettingsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const authUser = useAppSelector(selectUser);

    const {data: profile, isLoading, isError, refetch} = useUser(authUser?.uid);

    const header = (
        <PageHeader
            title='General'
            helper='Set your preferences for the app.'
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

    // ── Failed OR absent profile: no preferences to seed — retryable error ──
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
                            <SettingsSectionCard title='Preferences'>
                                <Stack spacing={1.5}>
                                    <GeneralPreferencesForm user={profile} />
                                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                        {STORED_ONLY_CAPTION}
                                    </Typography>
                                </Stack>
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

export default GeneralSettingsPage;
