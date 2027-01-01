import {useState} from 'react';
import {Box, Button, Container, Stack, Typography} from '@mui/material';
import {alpha, darken, type Theme} from '@mui/material/styles';
import {Link} from 'react-router-dom';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import Logout from '@mui/icons-material/Logout';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import BillingPeriodSwitch from '@modules/settings/components/BillingPeriodSwitch';
import PlanCards from '@modules/settings/components/PlanCards';
import PlanRequestedBanner from '@modules/settings/components/PlanRequestedBanner';
import RequestPlanDialog from '@modules/settings/components/RequestPlanDialog';
import SupportMessageDialog from '@modules/settings/components/SupportMessageDialog';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {MESSAGE_SENT} from '@modules/settings/constants/support';
import {usePlanUsage} from '@modules/settings/hooks/usePlanUsage';
import {getBillingPeriod} from '@modules/settings/utils/billing';
import {useOwnedOrganization} from '@/hooks/organizations.hooks';
import {useAppSelector} from '@redux/hooks';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import type {BillingPeriod} from '@/types/firestore';
import {formButtonSx} from '@utils/mui/formButtonSx';
import AppLogo from '@modules/app/components/AppLogo';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import NoticeSnackbar from '@modules/app/components/NoticeSnackbar';
import type {Notice} from '@modules/app/types';

const linkSx = {...formButtonSx, px: 2.5, color: 'text.primary', borderColor: 'borderLight'};

const pausedPageSx = ({palette}: Theme) => ({
    position: 'relative' as const,
    isolation: 'isolate' as const,
    background: `radial-gradient(ellipse at 68% 115%, ${alpha(palette.primary.main, 0.13)}, transparent 58%),
        linear-gradient(135deg, ${darken(palette.background.default, 0.7)}, ${darken(palette.background.default, 0.42)})`,
    '& [data-lock-actions] .MuiButton-root': {
        minHeight: {xs: 52, md: 60}, minWidth: {sm: 150, md: 172}, borderRadius: '20px',
        fontSize: {xs: '1rem', md: '1.1rem'}, borderColor: alpha(palette.text.secondary, 0.25),
        background: `linear-gradient(160deg, ${alpha(palette.text.primary, 0.055)}, ${alpha(palette.background.paper, 0.18)})`,
        boxShadow: `inset 0 1px 5px ${alpha(palette.primary.light, 0.09)}`,
        '& .MuiButton-startIcon': {mr: 1.5, '& svg': {fontSize: 24}},
        '&[data-main], &:hover:not(.Mui-disabled), &.Mui-focusVisible': {
            borderColor: palette.primary.light, backgroundColor: alpha(palette.primary.main, 0.12),
            boxShadow: `inset 0 0 18px ${alpha(palette.primary.main, 0.24)}, 0 0 24px ${alpha(palette.primary.main, 0.18)}`,
        },
        '&.Mui-focusVisible': {outline: '2px solid currentColor', outlineOffset: 4},
    },
});

function PausedBackdrop(): React.JSX.Element {
    return (
        <Box component='svg' aria-hidden='true' viewBox='0 0 1080 650' preserveAspectRatio='none'
            sx={{position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: -1, pointerEvents: 'none', color: 'primary.main'}}>
            <defs>
                <linearGradient id='pause-rim'>
                    <stop stopColor='currentColor' stopOpacity='.05' />
                    <stop offset='.7' stopColor='currentColor' />
                    <stop offset='1' stopColor='currentColor' stopOpacity='.15' />
                </linearGradient>
                <path id='pause-curve' d='M-10 164 C85 83 215 112 330 -10 M580 660 C832 510 902 633 1090 425' />
            </defs>
            <g stroke='url(#pause-rim)' fill='none'>
                <use href='#pause-curve' strokeWidth='54' opacity='.45' style={{filter: 'blur(30px)'}} />
                <use href='#pause-curve' strokeWidth='1.6' />
            </g>
        </Box>
    );
}

/** What the main owner sees in place of the app after the free trial, or while TableTune has paused the organization. */
function OrganizationLockedPage(): React.JSX.Element | null {
    const organization = useOwnedOrganization();
    const usage = usePlanUsage(organization?.id);
    const hasVenue = Boolean(useAppSelector(selectSelectedVenueId));
    const {handleLogout, isLoggingOut, logoutError} = useDashboardActions();
    const [isDialogOpen, setDialogOpen] = useState(false);
    const [isWriting, setWriting] = useState(false);
    const [notice, setNotice] = useState<Notice>();
    // Kept while the window closes, or its title would change on the way out.
    const [plan, setPlan] = useState(BILLING_PLANS[0]);
    const [chosenPeriod, setChosenPeriod] = useState<BillingPeriod>();
    const period = chosenPeriod ?? getBillingPeriod(organization);

    if (!organization) return null;

    const isPaused = Boolean(organization.pausedAt);

    return (
        <Container
            component='main'
            maxWidth={isPaused ? false : 'lg'}
            sx={theme => ({
                minHeight: '100vh', '@supports (height: 100dvh)': {minHeight: '100dvh'},
                display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3,
                pt: 'calc(24px + env(safe-area-inset-top))', pb: 'calc(24px + env(safe-area-inset-bottom))',
                ...(isPaused && {gap: {xs: 3.5, sm: 5}, ...pausedPageSx(theme)}),
            })}
        >
            {isPaused && <PausedBackdrop />}
            {logoutError && <ErrorBanner error={logoutError} />}

            <Stack spacing={isPaused ? 2 : 1} sx={{alignItems: 'center', textAlign: 'center'}}>
                <AppLogo alt='TableTune' sx={{width: isPaused ? {xs: 124, sm: 156} : 88, aspectRatio: '1'}} />
                <Typography component='h1' sx={{fontWeight: 700, fontSize: isPaused ? 'clamp(2rem, 5vw, 3.4rem)' : {xs: '1.5rem', md: '2rem'},
                    lineHeight: 1.2, ...(isPaused && {textWrap: 'balance', letterSpacing: '-0.035em'})}}>
                    {isPaused ? <>Your organization is <Box component='span' sx={{
                        backgroundImage: theme => theme.palette.gradientPrimary, backgroundClip: 'text', color: 'transparent',
                        '@media (forced-colors: active)': {color: 'CanvasText'},
                    }}>paused</Box></> : 'Your free trial has ended'}
                </Typography>
                <Typography color='text.secondary' sx={isPaused ? {maxWidth: 840, fontSize: 'clamp(1rem, 2.2vw, 1.35rem)', textWrap: 'balance'} : {maxWidth: 600}}>
                    {isPaused ? 'Write to us and we turn it on again.' : 'Choose a plan to go on with your team.'} Everything you saved is still here.
                </Typography>
            </Stack>

            {!isPaused && (
                <>
                    <PlanRequestedBanner organization={organization} />
                    <Box sx={{display: 'flex', justifyContent: 'center'}}><BillingPeriodSwitch value={period} onChange={setChosenPeriod} /></Box>
                    <PlanCards
                        period={period}
                        requestedId={period === getBillingPeriod(organization) ? organization.requestedPlan : null}
                        onSelect={(option) => {
                            setPlan(option);
                            setDialogOpen(true);
                        }}
                    />
                    <RequestPlanDialog open={isDialogOpen} organization={organization} plan={plan} period={period} usage={usage} onClose={() => setDialogOpen(false)} />
                </>
            )}

            <Stack data-lock-actions direction={{xs: 'column', sm: 'row'}} spacing={isPaused ? {xs: 1.5, sm: 2.5} : 1.5}
                sx={{justifyContent: 'center', ...(isPaused && {alignSelf: 'center', width: {xs: 'min(100%, 320px)', sm: 'auto'}})}}>
                {/* Both pages need a venue, which an owner who never finished the setup does not have. */}
                {hasVenue && <Button data-main component={Link} to='/admin/settings/account' variant='outlined' startIcon={<PersonOutlined />} sx={linkSx}>Account</Button>}
                {hasVenue && !isPaused
                    ? <Button component={Link} to='/support' variant='outlined' startIcon={<SupportAgentOutlined />} sx={linkSx}>Support</Button>
                    : (
                        <Button data-main={hasVenue ? undefined : true} variant='outlined' startIcon={<EmailOutlined />} sx={linkSx}
                            onClick={() => {
                                setNotice(undefined);
                                setWriting(true);
                            }}>Write to us</Button>
                    )}
                <Button variant='outlined' startIcon={<Logout />} disabled={isLoggingOut} onClick={() => { void handleLogout(); }} sx={linkSx}>Log Out</Button>
            </Stack>
            <SupportMessageDialog
                open={isWriting}
                page={null}
                period={period}
                questionExample={isPaused
                    ? 'For example: Why is our organization paused, and what do you need from us to turn it on again?'
                    : 'For example: Our free trial ended before we could try the app. Can we have a few more days?'}
                onClose={() => setWriting(false)}
                onSent={() => {
                    setWriting(false);
                    setNotice(MESSAGE_SENT);
                }}
            />
            <NoticeSnackbar notice={notice} onClose={() => setNotice(undefined)} />
        </Container>
    );
}

export default OrganizationLockedPage;
