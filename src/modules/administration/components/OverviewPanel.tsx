import {useMemo} from 'react';
import {Box, Stack, useTheme} from '@mui/material';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';

import CustomerActivityCard from '@modules/administration/components/CustomerActivityCard';
import NeedsAttentionCard from '@modules/administration/components/NeedsAttentionCard';
import OverviewMetricCard from '@modules/administration/components/OverviewMetricCard';
import UpcomingRenewals from '@modules/administration/components/UpcomingRenewals';
import type {LoadState, PaymentSource} from '@modules/administration/hooks/usePaymentSources';
import type {Customer} from '@modules/administration/types';
import type {AttentionItem} from '@modules/administration/utils/attention';
import {getCustomersPath, TRIAL_ENDING_DAYS} from '@modules/administration/utils/customerFilters';
import {describeChange, getRenewals, totalReceived} from '@modules/administration/utils/overviewMetrics';
import type {CustomerCounts} from '@modules/administration/utils/overviewMetrics';
import type {OverviewPeriod} from '@modules/administration/utils/overviewPeriod';
import {formatEuros} from '@modules/settings/utils/billing';
import type {FirestoreServiceError} from '@/services/errors';
import type {Organization} from '@/types/firestore';
import {countDays} from '@/utils/organizationAccess';

/** One of the questions the page asks the database. */
interface PageSource<T> {
    data: T | undefined;
    error: FirestoreServiceError | null;
    isError: boolean;
    refetch: () => unknown;
}

interface OverviewPanelProps {
    isPhone: boolean;
    now: Date;
    period: OverviewPeriod;
    organizations: PageSource<Organization[]>;
    requests: PageSource<unknown>;
    support: PageSource<unknown>;
    payments: PaymentSource;
    customers: readonly Customer[];
    counts: CustomerCounts;
    attention: readonly AttentionItem[];
    onNavigate: (path: string) => void;
    onOpenCustomer: (customer: Customer) => void;
    onOpenPayments: () => void;
}

const getState = ({data, isError}: PageSource<unknown>): LoadState => data !== undefined ? 'ready' : isError ? 'failed' : 'loading';

/** How TableTune itself is doing, and what its admin has to do next. It only reads. */
function OverviewPanel({
    isPhone, now, period, organizations, requests, support, payments, customers, counts, attention, onNavigate, onOpenCustomer, onOpenPayments,
}: OverviewPanelProps) {
    const {palette} = useTheme();
    const customersState = getState(organizations);
    // Without the customers nobody knows whose payment it is, and a failure there explains more than waiting here.
    const payingState = customersState === 'ready' ? payments.state : customersState;
    const received = useMemo(() => payments.data ? totalReceived(payments.data, period) : {total: 0, previous: 0}, [payments.data, period]);
    const renewals = useMemo(() => getRenewals(customers, now), [customers, now]);
    const retryCustomers = () => { void organizations.refetch(); };
    const loadPayments = customersState === 'failed' ? retryCustomers : payments.load;
    const retryBase = () => { for (const source of [organizations, requests]) if (getState(source) === 'failed') void source.refetch(); };
    const base = [organizations, requests].find((source) => getState(source) === 'failed');
    const failures = [
        ...(base ? [{operation: 'load-administration' as const, error: base.error, onRetry: retryBase}] : []),
        ...(getState(support) === 'failed' ? [{operation: 'load-support' as const, error: support.error, onRetry: () => { void support.refetch(); }}] : []),
    ];

    return (
        <Stack spacing={{xs: 1.5, md: 2.5}}>
            <Box role='group' aria-label='Key numbers' sx={{display: 'grid', gridTemplateColumns: {xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))'}, gap: {xs: 1.25, md: 2.25}}}>
                <OverviewMetricCard
                    label='Paying customers'
                    Icon={PeopleAltOutlined}
                    color={palette.primary.main}
                    state={payingState}
                    value={counts.paying.toLocaleString('en-US')}
                    description={`of ${counts.onPlan.toLocaleString('en-US')} on a plan now`}
                    onOpen={() => onNavigate(getCustomersPath({access: 'active', payment: 'paid'}))}
                    onLoad={loadPayments}
                />
                <OverviewMetricCard
                    label='Active trials'
                    Icon={AccessTimeOutlined}
                    color={palette.secondary.main}
                    state={customersState}
                    value={counts.activeTrials.toLocaleString('en-US')}
                    description={`${counts.trialsEnding || 'None'} ending within ${countDays(TRIAL_ENDING_DAYS)}`}
                    onOpen={() => onNavigate(getCustomersPath({access: 'trial', started: 'yes'}))}
                    onLoad={retryCustomers}
                />
                <OverviewMetricCard
                    label='Payments received'
                    Icon={AccountBalanceWalletOutlined}
                    color={palette.success.main}
                    state={payingState}
                    value={formatEuros(received.total)}
                    description={describeChange(received, period.length)}
                    onOpen={onOpenPayments}
                    onLoad={loadPayments}
                />
                <OverviewMetricCard
                    label='Paused accounts'
                    Icon={PauseCircleOutlined}
                    color={palette.warning.main}
                    state={customersState}
                    value={counts.paused.toLocaleString('en-US')}
                    description={`${counts.pausedInPeriod || 'None'} in ${period.key === 'custom' ? 'this period' : `the ${period.label.toLowerCase()}`}`}
                    onOpen={() => onNavigate(getCustomersPath({access: 'paused'}))}
                    onLoad={retryCustomers}
                />
            </Box>
            {/* What needs an answer comes first for the keyboard and on a phone. Beside each other, the chart stands on the left. */}
            <Box sx={{
                display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: {xs: 1.5, md: 2.25},
                '@media (min-width: 768px)': {gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', '& > :first-of-type': {order: 1}},
                '@media (min-width: 1200px)': {gridTemplateColumns: 'minmax(0, 1.72fr) minmax(0, 1fr)'},
            }}>
                <NeedsAttentionCard items={attention} isLoading={[organizations, requests, support].some((source) => getState(source) === 'loading')} failures={failures} />
                <CustomerActivityCard
                    organizations={organizations.data}
                    period={period}
                    error={organizations.isError ? organizations.error : null}
                    onRetry={retryCustomers}
                />
            </Box>
            <UpcomingRenewals
                isPhone={isPhone}
                renewals={renewals}
                payments={customersState === 'failed' ? {...payments, state: 'failed', error: organizations.error, load: retryCustomers} : {...payments, state: payingState}}
                now={now}
                onReview={onOpenCustomer}
            />
        </Stack>
    );
}

export default OverviewPanel;
