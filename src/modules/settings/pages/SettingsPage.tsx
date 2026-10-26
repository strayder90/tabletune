import React, {useMemo} from 'react';
import {useNavigate} from 'react-router-dom';
import {Grid, useMediaQuery, useTheme} from '@mui/material';

import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import PageHeader from '@modules/app/components/PageHeader';
import PageScrollArea from '@modules/app/components/PageScrollArea';
import PageShell from '@modules/app/components/PageShell';
import ErrorState from '@modules/app/components/ErrorState';
import MobileBottomNav from '@modules/dashboard/components/MobileBottomNav';
import {useDashboardView} from '@modules/dashboard/hooks/useDashboardView';
import {useDrawer} from '@modules/dashboard/hooks/useDrawer';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {SETTINGS_CATEGORIES} from '@modules/settings/constants/settingsCategories';
import {isSettingsGateSatisfied} from '@modules/settings/utils/settingsGates';
import SettingsCard from '@modules/settings/components/SettingsCard';
// The static `SecurityCard` is deliberately NOT rendered any more: for this MVP
// its "Coming soon" chip is false and it duplicates the new navigable Security
// card. The component and its test stay in the repo for future reuse as a
// branded security strip (see `docs/settingsProgress.md` D4 addendum) — only the
// render below was removed, not the file.

/**
 * Settings hub — a permission-filtered catalogue of settings destinations.
 *
 * The hub itself is deliberately UNGATED at the route level: every operator
 * who can open the dashboard can browse the catalogue (there is no data or
 * action on the hub to protect). Each entry's destination is gated here,
 * fail-closed, so a role only ever sees cards it can actually use — and a
 * settled-but-failed gate read surfaces a retryable error instead of a dead
 * grid.
 */
/**
 * Mobile bottom-nav destinations. `menu` is handled separately — it toggles the
 * navigation drawer instead of routing — so it is deliberately absent: the
 * narrowed union left after that guard is exactly this map's key set.
 */
const MOBILE_SECTION_ROUTES = {
    overview: '/dashboard',
    events: '/operations/events',
    reservations: '/operations/reservations',
} as const;

/**
 * Settings hub — renders the catalogue of settings destinations.
 *
 * MVP scope (see `docs/settingsProgress.md`): the hub renders exactly the three
 * self-service surfaces that exist — Account, Security and General — each a
 * navigable, UNGATED card, because every operator manages their own profile.
 * The remaining eight categories stay commented out in the catalogue constant
 * (kept verbatim so Tier 2 re-enables them with a single uncomment); the
 * full-width strip layout below is the slot the Subscription & Billing card
 * re-occupies when that happens.
 */
function SettingsPage(): React.JSX.Element {
    const navigate = useNavigate();
    const theme = useTheme();
    const permissions = usePermissionGate();
    const {mobileSection, setMobileSection} = useDashboardView();
    const {isDrawerOpen, toggleDrawer, closeDrawer} = useDrawer();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    // Sanctioned custom breakpoint: MUI keys cannot express 360px, and at that
    // width two half-width cards are comfortably tappable (≥44px targets).
    const twoCol = useMediaQuery('(min-width:360px)');

    const visibleCategories = useMemo(
        () => SETTINGS_CATEGORIES.filter((category) => isSettingsGateSatisfied(category.gate, permissions)),
        [permissions]
    );

    const header = (
        <PageHeader
            title='Settings'
            helper='Manage your TableTune workspace and venue.'
            onBack={() => navigate(-1)}
            onToggleDrawer={toggleDrawer}
        />
    );

    // ── Loading state: header + spinner, nothing else ──
    if (!permissions.isReady) {
        return (
            <PageShell background={theme.palette.gradientDark}>
                {header}
                <LoadingSpinner />
            </PageShell>
        );
    }

    // ── Settled but failed gate read: retryable error state ──
    if (permissions.isError) {
        return (
            <PageShell background={theme.palette.gradientDark}>
                {header}
                <PageScrollArea>
                    <ErrorState onRetry={permissions.retry} />
                </PageScrollArea>
            </PageShell>
        );
    }

    return (
        <PageShell background={theme.palette.gradientDark}>
            {header}

            {/* Scrollable catalogue */}
            <PageScrollArea>
                <Grid container spacing={{xs: 1.5, md: 2}} sx={{mt: {xs: 1.5, md: 2}, alignItems: 'stretch'}}>
                    {visibleCategories.map((category) => (
                        category.fullWidth ? (
                            <Grid key={category.id} size={12}>
                                <SettingsCard
                                    title={category.title}
                                    description={category.description}
                                    meta={category.meta}
                                    icon={category.icon}
                                    accentToken={category.accentToken}
                                    to={category.to}
                                    wide
                                />
                            </Grid>
                        ) : (
                            <Grid key={category.id} size={twoCol ? {xs: 6, sm: 6, md: 6} : 12}>
                                <SettingsCard
                                    title={category.title}
                                    description={category.description}
                                    meta={category.meta}
                                    icon={category.icon}
                                    accentToken={category.accentToken}
                                    to={category.to}
                                />
                            </Grid>
                        )
                    ))}
                </Grid>
            </PageScrollArea>

            {/* Mobile bottom navigation — same section wiring as the other
                shell pages (menu toggles the drawer, sections navigate). */}
            {isMobile && (
                <MobileBottomNav
                    value={mobileSection}
                    isMenuActive={isDrawerOpen}
                    onChange={(newValue) => {
                        if (newValue === 'menu') {
                            toggleDrawer();

                            return;
                        }

                        closeDrawer();
                        setMobileSection(newValue);
                        navigate(MOBILE_SECTION_ROUTES[newValue]);
                    }}
                />
            )}
        </PageShell>
    );
}

export default SettingsPage;
