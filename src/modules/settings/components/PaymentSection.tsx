import {useState} from 'react';
import {Box, Button, Stack, Typography, useTheme} from '@mui/material';
import {alpha} from '@mui/material/styles';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import PayPalIcon from '@modules/app/components/PayPalIcon';
import StatusPill from '@modules/app/components/StatusPill';
import PlanLimitWarning from '@modules/settings/components/PlanLimitWarning';
import PlanRequestedBanner from '@modules/settings/components/PlanRequestedBanner';
import RequestPlanDialog from '@modules/settings/components/RequestPlanDialog';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {supportMailto} from '@modules/settings/constants/support';
import {tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import type {PaymentSectionProps} from '@modules/settings/types';
import {formButtonSx, formSubmitButtonSx} from '@utils/mui/formButtonSx';

const mainButtonSx = {...formButtonSx, ...formSubmitButtonSx, minHeight: 50, borderRadius: '16px', px: 3.5, flexShrink: 0};

/** The step after comparing: the request for the chosen plan. PayPal is not connected yet, so nothing is paid here. */
function PaymentSection({plan, usage, organization, isMainOwner}: PaymentSectionProps): React.JSX.Element {
    const {palette} = useTheme();
    const [isDialogOpen, setDialogOpen] = useState(false);
    const isCurrent = organization?.status === 'active' && organization.plan === plan.id;
    const isRequested = organization?.requestedPlan === plan.id;

    function renderAction() {
        if (isCurrent) return <StatusPill uppercase={false} label='Your plan' color={palette.success.main} />;

        if (isRequested) return <StatusPill uppercase={false} label='Requested' color={palette.primary.main} />;

        // Without a record, as before the free trial, there is nowhere to write the request.
        if (!organization) {
            return <Button variant='contained' href={supportMailto(`Subscribe to TableTune ${plan.name}`)} sx={mainButtonSx}>Write to us</Button>;
        }

        return isMainOwner ? <Button variant='contained' onClick={() => setDialogOpen(true)} sx={mainButtonSx}>Request {plan.name}</Button> : null;
    }

    return (
        <SettingsPanel title='Payment' helper='Request a plan. We turn it on for your whole team.' Icon={CreditCardOutlined}>
            <Stack spacing={2.5}>
                {organization && <PlanRequestedBanner organization={organization} />}

                <Stack
                    direction='row'
                    spacing={{xs: 1.5, sm: 2.5}}
                    sx={{
                        alignItems: 'center', px: {xs: 1.5, sm: 3}, py: 1.5, borderRadius: '16px',
                        border: `1px solid ${alpha(palette.primary.main, 0.35)}`, bgcolor: alpha(palette.primary.main, 0.06),
                    }}
                >
                    <PayPalIcon aria-hidden sx={{fontSize: 32, color: 'primary.main'}} />
                    <Box sx={{flex: 1, minWidth: 0}}>
                        <Typography sx={{fontWeight: 700}}>PayPal</Typography>
                        <Typography variant='body2' sx={tintedTextSx}>Until you can pay here, we contact you about the payment.</Typography>
                    </Box>
                    <StatusPill uppercase={false} dot={false} label='Coming soon' color={palette.primary.main} />
                </Stack>

                <PlanLimitWarning plan={plan} usage={usage} />

                {organization && !isMainOwner && (
                    <AppBanner severity='info'>Only the owner who registered your organization can request a plan.</AppBanner>
                )}

                <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between'}}>
                    <Stack direction='row' spacing={2} sx={{alignItems: 'center'}}>
                        <AccountBalanceWalletOutlined aria-hidden sx={{fontSize: 28, color: 'primary.main'}} />
                        <Box>
                            <Typography sx={{fontWeight: 700}}>{plan.name} · €{plan.monthlyPrice} per month</Typography>
                            <Typography variant='body2' sx={tintedTextSx}>Billed every month. Cancel at any time.</Typography>
                        </Box>
                    </Stack>
                    {renderAction()}
                </Stack>
            </Stack>

            {organization && (
                <RequestPlanDialog open={isDialogOpen} organizationId={organization.id} plan={plan} usage={usage} onClose={() => setDialogOpen(false)} />
            )}
        </SettingsPanel>
    );
}

export default PaymentSection;
