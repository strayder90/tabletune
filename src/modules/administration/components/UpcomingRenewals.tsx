import {Box, Button, Skeleton, Stack, Typography, useTheme} from '@mui/material';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import {Link} from 'react-router-dom';

import CustomerAvatar from '@modules/administration/components/CustomerAvatar';
import {OverviewCard, OverviewFailure} from '@modules/administration/components/OverviewCard';
import type {PaymentSource} from '@modules/administration/hooks/usePaymentSources';
import type {Customer} from '@modules/administration/types';
import {getCustomersPath, RENEWAL_DAYS} from '@modules/administration/utils/customerFilters';
import {getPlan} from '@modules/administration/utils/customers';
import {countCalendarDays} from '@modules/administration/utils/overviewMetrics';
import DataTable from '@modules/app/components/DataTable';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import StatusPill from '@modules/app/components/StatusPill';
import {formatDateMedium} from '@/utils/date-utils';
import {countDays} from '@/utils/organizationAccess';
import {formButtonSx} from '@utils/mui/formButtonSx';

const MOST_SHOWN = 5;

interface UpcomingRenewalsProps {
    isPhone: boolean;
    renewals: readonly Customer[];
    payments: PaymentSource;
    now: Date;
    onReview: (customer: Customer) => void;
}

const planName = ({organization: {plan}}: Customer) => plan && getPlan(plan).name;
const paidThrough = ({paidUntil}: Customer) => paidUntil ?? '';

function TimeLeft({customer, now}: {customer: Customer; now: Date}) {
    const {palette} = useTheme();
    const days = countCalendarDays(paidThrough(customer), now);

    return (
        <StatusPill
            label={days === 0 ? 'Today' : countDays(days)}
            color={days <= 3 ? palette.error.main : days <= 7 ? palette.warning.main : palette.primary.main}
            uppercase={false}
            dot={false}
        />
    );
}

/** Whose paid time ends in the next 30 days, the next one first. */
function UpcomingRenewals({isPhone, renewals, payments, now, onReview}: UpcomingRenewalsProps) {
    const shown = renewals.slice(0, MOST_SHOWN);
    const review = (customer: Customer) => (
        <Button variant='outlined' size='small' aria-label={`Review ${customer.organization.name}`} onClick={(event) => {
            event.stopPropagation();
            onReview(customer);
        }} sx={{...formButtonSx, px: 2}}>
            Review
        </Button>
    );

    function content() {
        if (payments.state === 'failed') return <OverviewFailure error={payments.error} operation='load-payments' onRetry={payments.load} />;

        if (payments.state === 'loading') {
            return <Stack spacing={1.5}>{[0, 1, 2].map((row) => <Skeleton key={row} variant='rounded' height={48} sx={{borderRadius: '10px'}} />)}</Stack>;
        }

        if (payments.state === 'idle') {
            return (
                <Stack spacing={2} sx={{alignItems: 'center', py: 2}}>
                    <EmptyListMessage
                        icon={<EventRepeatOutlined sx={{fontSize: 44, color: 'textMuted'}} />}
                        title='Payments are not loaded yet'
                        description='With this many customers they are only read when you ask for them.'
                    />
                    <Button variant='outlined' onClick={payments.load} sx={formButtonSx}>Load payments</Button>
                </Stack>
            );
        }

        if (shown.length === 0) {
            return (
                <Box sx={{py: 3}}>
                    <EmptyListMessage
                        icon={<EventAvailableOutlined sx={{fontSize: 44, color: 'success.main'}} />}
                        title='No upcoming renewals'
                        description={`No customer payments expire within the next ${RENEWAL_DAYS} days.`}
                    />
                </Box>
            );
        }

        if (isPhone) {
            return (
                <Stack component='ul' sx={{listStyle: 'none', m: 0, p: 0, '& > li + li': {borderTop: 1, borderColor: 'glassBorder'}}}>
                    {shown.map((customer) => (
                        <Stack component='li' key={customer.organization.id} direction='row' spacing={1.25} sx={{alignItems: 'center', py: 1.25}}>
                            <CustomerAvatar id={customer.organization.id} name={customer.organization.name} />
                            <Box sx={{flex: 1, minWidth: 0}}>
                                <Typography sx={{fontSize: '0.9rem', fontWeight: 600, lineHeight: 1.3, overflowWrap: 'anywhere', display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden'}}>
                                    {customer.organization.name}
                                </Typography>
                                <Typography variant='body2' sx={{color: 'textMuted'}}>
                                    {[planName(customer), formatDateMedium(paidThrough(customer))].filter(Boolean).join(' · ')}
                                </Typography>
                            </Box>
                            <Stack spacing={0.75} sx={{alignItems: 'flex-end', flexShrink: 0}}>
                                <TimeLeft customer={customer} now={now} />
                                {review(customer)}
                            </Stack>
                        </Stack>
                    ))}
                </Stack>
            );
        }

        return (
            // The card around it has the frame already.
            <Box sx={{mx: {xs: -1.75, md: -2.5}, mb: {xs: -1.75, md: -2.5}, '& .MuiTableContainer-root': {border: 0, borderRadius: '0 0 16px 16px', bgcolor: 'transparent'}}}>
                <DataTable
                    rows={shown}
                    getRowKey={({organization}) => organization.id}
                    onRowClick={onReview}
                    columns={[
                        {label: 'Customer', render: ({organization: {id, name}}) => (
                            <Stack direction='row' spacing={1.5} sx={{alignItems: 'center'}}>
                                <CustomerAvatar id={id} name={name} />
                                <Typography component='span' sx={{fontSize: '0.9rem', fontWeight: 600, overflowWrap: 'anywhere'}}>{name}</Typography>
                            </Stack>
                        )},
                        {label: 'Plan', render: planName},
                        {label: 'Paid through', render: (customer) => formatDateMedium(paidThrough(customer))},
                        {label: 'Time left', render: (customer) => <TimeLeft customer={customer} now={now} />},
                        {label: 'Action', render: review},
                    ]}
                />
            </Box>
        );
    }

    return (
        <OverviewCard
            title='Upcoming renewals'
            action={shown.length > 0 && (
                <Button component={Link} to={getCustomersPath({renewingWithin: RENEWAL_DAYS})} endIcon={<ArrowForwardRounded />} sx={{...formButtonSx, px: 1}}>
                    View all
                </Button>
            )}
        >
            {content()}
        </OverviewCard>
    );
}

export default UpcomingRenewals;
