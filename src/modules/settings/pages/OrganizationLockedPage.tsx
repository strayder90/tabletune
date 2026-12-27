import {useState} from 'react';
import {Box, Button, Container, Grid, Stack, Typography} from '@mui/material';
import {Link} from 'react-router-dom';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import Logout from '@mui/icons-material/Logout';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import SupportAgentOutlined from '@mui/icons-material/SupportAgentOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import {useDashboardActions} from '@modules/dashboard/hooks/useDashboardActions';
import PlanCard from '@modules/settings/components/PlanCard';
import PlanRequestedBanner from '@modules/settings/components/PlanRequestedBanner';
import RequestPlanDialog from '@modules/settings/components/RequestPlanDialog';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {supportMailto} from '@modules/settings/constants/support';
import {usePlanUsage} from '@modules/settings/hooks/usePlanUsage';
import {useOwnedOrganization} from '@/hooks/organizations.hooks';
import {useAppSelector} from '@redux/hooks';
import {selectSelectedVenueId} from '@redux/venue/venueSelectors';
import {formButtonSx} from '@utils/mui/formButtonSx';

const linkSx = {...formButtonSx, px: 2.5, color: 'text.primary', borderColor: 'borderLight'};

/** What the main owner sees in place of the app after the free trial, or while TableTune has paused the organization. */
function OrganizationLockedPage(): React.JSX.Element | null {
    const organization = useOwnedOrganization();
    const usage = usePlanUsage(organization?.id);
    const hasVenue = Boolean(useAppSelector(selectSelectedVenueId));
    const {handleLogout, isLoggingOut, logoutError} = useDashboardActions();
    const [isDialogOpen, setDialogOpen] = useState(false);
    // Kept while the window closes, or its title would change on the way out.
    const [plan, setPlan] = useState(BILLING_PLANS[0]);

    if (!organization) return null;

    const isPaused = Boolean(organization.pausedAt);

    return (
        <Container
            component='main'
            maxWidth='lg'
            sx={{
                minHeight: ['100vh', '100dvh'], display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 3,
                pt: 'calc(24px + env(safe-area-inset-top))', pb: 'calc(24px + env(safe-area-inset-bottom))',
            }}
        >
            {logoutError && <AppBanner severity='error'>{logoutError}</AppBanner>}

            <Stack spacing={1} sx={{alignItems: 'center', textAlign: 'center'}}>
                <Box component='img' src='/tabletune-logo.png' alt='TableTune' sx={{width: 88, height: 88}} />
                <Typography component='h1' sx={{fontWeight: 700, fontSize: {xs: '1.5rem', md: '2rem'}, lineHeight: 1.2}}>
                    {isPaused ? 'Your organization is paused' : 'Your free trial has ended'}
                </Typography>
                <Typography color='text.secondary' sx={{maxWidth: 600}}>
                    {isPaused ? 'Write to us and we turn it on again.' : 'Choose a plan to go on with your team.'} Everything you saved is still here.
                </Typography>
            </Stack>

            {!isPaused && (
                <>
                    <PlanRequestedBanner organization={organization} />
                    <Grid container spacing={2}>
                        {BILLING_PLANS.map((option) => (
                            <Grid key={option.id} size={{xs: 12, md: 4}}>
                                <PlanCard
                                    plan={option}
                                    isRequested={option.id === organization.requestedPlan}
                                    onSelect={() => {
                                        setPlan(option);
                                        setDialogOpen(true);
                                    }}
                                />
                            </Grid>
                        ))}
                    </Grid>
                    <RequestPlanDialog open={isDialogOpen} organizationId={organization.id} plan={plan} usage={usage} onClose={() => setDialogOpen(false)} />
                </>
            )}

            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} sx={{justifyContent: 'center'}}>
                {/* Both pages need a venue, which an owner who never finished the setup does not have. */}
                {hasVenue && <Button component={Link} to='/admin/settings/account' variant='outlined' startIcon={<PersonOutlined />} sx={linkSx}>Account</Button>}
                {hasVenue && !isPaused
                    ? <Button component={Link} to='/support' variant='outlined' startIcon={<SupportAgentOutlined />} sx={linkSx}>Support</Button>
                    : <Button href={supportMailto('TableTune support')} variant='outlined' startIcon={<EmailOutlined />} sx={linkSx}>Write to us</Button>}
                <Button variant='outlined' startIcon={<Logout />} disabled={isLoggingOut} onClick={() => { void handleLogout(); }} sx={linkSx}>Log Out</Button>
            </Stack>
        </Container>
    );
}

export default OrganizationLockedPage;
