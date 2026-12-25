import {useState} from 'react';
import {Box, Button, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';

import AppBanner from '@modules/app/components/AppBanner';
import PayPalIcon from '@modules/app/components/PayPalIcon';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import {supportMailto} from '@modules/settings/constants/support';
import {tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import type {PaymentSectionProps} from '@modules/settings/types';
import {exceededLimits} from '@modules/settings/utils/billing';
import {formButtonSx, formSubmitButtonSx} from '@utils/mui/formButtonSx';

/** How to pay for the chosen plan. PayPal is not connected yet, so subscribing points to support and charges nothing. */
function PaymentSection({plan, usage}: PaymentSectionProps): React.JSX.Element {
    const [isUnavailableShown, setUnavailableShown] = useState(false);
    const exceeded = exceededLimits(plan, usage);

    return (
        <SettingsPanel title='Payment' helper='Manage your payment method and subscription.' Icon={CreditCardOutlined}>
            <Stack spacing={2.5}>
                <Stack
                    direction='row'
                    spacing={{xs: 1.5, sm: 2.5}}
                    sx={({palette}) => ({
                        alignItems: 'center', px: {xs: 1.5, sm: 3}, py: 1.5, borderRadius: '16px',
                        border: `1.5px solid ${palette.primary.main}`, bgcolor: alpha(palette.primary.main, 0.06),
                    })}
                >
                    <PayPalIcon aria-hidden sx={{fontSize: 32, color: 'primary.main'}} />
                    <Box sx={{flex: 1, minWidth: 0}}>
                        <Typography sx={{fontWeight: 700}}>PayPal</Typography>
                        <Typography variant='body2' sx={tintedTextSx}>Pay with your PayPal balance, bank or card.</Typography>
                    </Box>
                    <CheckCircleRounded aria-hidden sx={{fontSize: 28, color: 'primary.main'}} />
                </Stack>

                {exceeded.length > 0 && (
                    <AppBanner severity='warning'>
                        You already use more than {plan.name} includes: {exceeded
                            .map((key) => `${usage[key]} ${LIMIT_LABELS[key].toLowerCase()} (${plan.limits[key]} included)`)
                            .join(', ')}.
                    </AppBanner>
                )}

                <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between'}}>
                    <Stack direction='row' spacing={2} sx={{alignItems: 'center'}}>
                        <AccountBalanceWalletOutlined aria-hidden sx={{fontSize: 28, color: 'primary.main'}} />
                        <Box>
                            <Typography sx={{fontWeight: 700}}>{plan.name} · €{plan.monthlyPrice} per month</Typography>
                            <Typography variant='body2' sx={tintedTextSx}>Billed every month. Cancel at any time.</Typography>
                        </Box>
                    </Stack>
                    <Button
                        variant='contained'
                        startIcon={<PayPalIcon />}
                        onClick={() => setUnavailableShown(true)}
                        sx={{...formButtonSx, ...formSubmitButtonSx, minHeight: 50, borderRadius: '16px', px: 3.5, flexShrink: 0}}
                    >
                        Subscribe with PayPal
                    </Button>
                </Stack>

                {isUnavailableShown && (
                    <AppBanner severity='info'>
                        <Stack spacing={1.5} sx={{alignItems: 'flex-start'}}>
                            <span>PayPal payments aren&apos;t switched on yet, so nothing was charged. Write to us and we&apos;ll set up {plan.name} for you.</span>
                            <Button variant='outlined' href={supportMailto(`Subscribe to TableTune ${plan.name}`)} sx={formButtonSx}>
                                Write to us
                            </Button>
                        </Stack>
                    </AppBanner>
                )}
            </Stack>
        </SettingsPanel>
    );
}

export default PaymentSection;
