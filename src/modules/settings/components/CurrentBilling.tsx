import {Box, Divider, LinearProgress, Stack, Typography, useTheme} from '@mui/material';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CreditCardOutlined from '@mui/icons-material/CreditCardOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import EuroRounded from '@mui/icons-material/EuroRounded';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import SyncRounded from '@mui/icons-material/SyncRounded';

import StatusPill from '@modules/app/components/StatusPill';
import SettingsPanel from '@modules/settings/components/SettingsPanel';
import {LIMIT_ICONS, LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import {tintedTextSx} from '@modules/settings/styles/GradientPanel.styles';
import type {CurrentBillingProps} from '@modules/settings/types';
import {describePrice, describeSubscription, findPlan, getBillingPeriod, PLAN_LIMITS} from '@modules/settings/utils/billing';
import {formatDateMedium} from '@/utils/date-utils';
import {countDays, getTrialDaysLeft, getTrialEnd} from '@/utils/organizationAccess';

const rowIconSx = {fontSize: 24, color: 'primary.main'};

/** What the organization is on now, when it ends, and how its use compares with the chosen plan. */
function CurrentBilling({organization, plan, usage}: CurrentBillingProps): React.JSX.Element {
    const {palette} = useTheme();
    const subscription = describeSubscription(organization);
    const tone = palette[subscription.tone].main;
    // While a request waits, the stored period belongs to the requested plan.
    const pricedPlan = organization?.requestedPlan ? undefined : findPlan(organization?.plan ?? null);
    const trialEnd = organization?.status === 'trial' ? getTrialEnd(organization) : null;
    const trialDays = (organization && getTrialDaysLeft(organization)) ?? 0;
    const trialNote = trialDays > 0 ? ` (${countDays(trialDays)} left)` : '';

    // The two columns of the wide layout; on small screens one follows the other.
    const details = [
        [
            {Icon: CalendarMonthOutlined, label: 'Expires', value: trialEnd ? `${formatDateMedium(trialEnd)}${trialNote}` : 'No end date'},
            {Icon: CreditCardOutlined, label: 'Next payment', value: 'None'},
            {Icon: SyncRounded, label: 'Payment method', value: 'None saved'},
        ],
        [
            ...(pricedPlan ? [{Icon: EuroRounded, label: 'Price', value: describePrice(pricedPlan, getBillingPeriod(organization))}] : []),
            {Icon: DescriptionOutlined, label: 'Invoices', value: 'No invoices yet'},
            ...(organization ? [{Icon: PersonOutlined, label: 'Customer since', value: formatDateMedium(organization.createdAt)}] : []),
        ],
    ];

    return (
        <SettingsPanel title='Current billing' helper='Your subscription details and usage overview.' Icon={BarChartRounded}>
            <Stack direction='row' spacing={1.5} divider={<Divider flexItem orientation='vertical' />} sx={{alignItems: 'center'}}>
                <StatusPill uppercase={false} label={subscription.plan} color={tone} />
                <StatusPill uppercase={false} dot={false} label={subscription.status} color={tone} />
            </Stack>

            <Box sx={{display: 'grid', gridTemplateColumns: {xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))'}}}>
                {details.map((column, index) => (
                    <Box
                        key={column[0].label}
                        sx={index === 0 ? {pr: {md: 2.5}} : {
                            pl: {md: 2.5}, borderLeft: {md: 1}, borderTop: {xs: 1, md: 0},
                            // Per size, because each responsive border above resets the colour.
                            borderColor: {xs: 'divider', md: 'divider'},
                        }}
                    >
                        {column.map(({Icon, label, value}, row) => (
                            <Stack
                                key={label}
                                direction='row'
                                spacing={{xs: 1.5, sm: 2}}
                                sx={{alignItems: 'center', py: 1.25, borderTop: row > 0 ? 1 : 0, borderColor: 'divider'}}
                            >
                                <Icon aria-hidden sx={rowIconSx} />
                                <Typography variant='body2' sx={[tintedTextSx, {width: {xs: 108, sm: 130}, flexShrink: 0}]}>{label}</Typography>
                                <Typography variant='body2' sx={{minWidth: 0}}>{value}</Typography>
                            </Stack>
                        ))}
                    </Box>
                ))}
            </Box>

            <Divider />

            <Box>
                <Stack direction='row' spacing={2} sx={{alignItems: 'center', mb: 0.5}}>
                    <InsightsOutlined aria-hidden sx={rowIconSx} />
                    <Typography component='h3' variant='body1' sx={{fontWeight: 700}}>What you use now, compared with {plan.name}</Typography>
                </Stack>
                {PLAN_LIMITS.map((key, row) => {
                    const Icon = LIMIT_ICONS[key];
                    const used = usage[key];
                    const limit = plan.limits[key];
                    const isOver = used !== undefined && used > limit;

                    return (
                        <Box
                            key={key}
                            sx={{
                                display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 1, py: 1.25, borderTop: row > 0 ? 1 : 0, borderColor: 'divider',
                                // Small screens put the bar under the label and the number.
                                gridTemplateColumns: {xs: '24px 1fr auto', sm: '24px 110px 1fr 100px'},
                                gridTemplateAreas: {xs: '"icon label value" "bar bar bar"', sm: '"icon label bar value"'},
                            }}
                        >
                            <Icon aria-hidden sx={{...rowIconSx, gridArea: 'icon'}} />
                            <Typography variant='body2' sx={{gridArea: 'label'}}>{LIMIT_LABELS[key]}</Typography>
                            <LinearProgress
                                variant='determinate'
                                aria-label={LIMIT_LABELS[key]}
                                color={isOver ? 'warning' : 'primary'}
                                value={Math.min(100, ((used ?? 0) / limit) * 100)}
                                sx={{gridArea: 'bar', height: 8, borderRadius: 4}}
                            />
                            <Typography
                                variant='body2'
                                sx={{gridArea: 'value', textAlign: 'right', fontWeight: 600, color: isOver ? 'warning.main' : 'text.primary'}}
                            >
                                {used ?? '—'} of {limit}
                            </Typography>
                        </Box>
                    );
                })}
            </Box>
        </SettingsPanel>
    );
}

export default CurrentBilling;
