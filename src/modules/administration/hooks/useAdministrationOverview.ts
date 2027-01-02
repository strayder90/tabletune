import {useMemo} from 'react';
import {useLocation, useMatch} from 'react-router-dom';

import {usePaymentSources} from '@modules/administration/hooks/usePaymentSources';
import type {AdministrationTab} from '@modules/administration/types';
import {getAttentionItems} from '@modules/administration/utils/attention';
import {needsPayments, parseCustomerFilters} from '@modules/administration/utils/customerFilters';
import {toCustomers} from '@modules/administration/utils/customers';
import {countAttention, countCustomers} from '@modules/administration/utils/overviewMetrics';
import {parsePeriod} from '@modules/administration/utils/overviewPeriod';
import {toPaidTimes} from '@modules/administration/utils/payments';
import {useLastShown} from '@/hooks/useLastShown';
import {useNow} from '@/hooks/useNow';
import type {Organization, RegistrationRequest, SupportTopic} from '@/types/firestore';

interface LoadedData {
    organizations: Organization[] | undefined;
    requests: readonly RegistrationRequest[] | undefined;
    support: Record<SupportTopic, number> | undefined;
}

/** Everything the page works out from what it has loaded. One calculation, so that a number and the list it opens can't differ. */
export function useAdministrationOverview(tab: AdministrationTab, {organizations, requests, support}: LoadedData) {
    const {search: address} = useLocation();
    const isShowingPayments = useMatch('/administration/overview/payments') !== null;
    // Whoever comes back to the Overview finds the same period.
    const periodAddress = useLastShown(tab === 'overview' ? address : undefined) ?? '';
    // A trial ends, a payment runs out and a day begins without anybody saving something.
    const now = useNow(60_000);
    const today = useMemo(() => new Date(now), [now]);

    const {totals: paymentTotals, list: paymentList} = usePaymentSources({
        organizations, isListed: isShowingPayments,
        isRequired: tab === 'customers' && needsPayments(parseCustomerFilters(new URLSearchParams(address))),
    });
    const customers = useMemo(() => {
        const known = organizations ?? [];

        return toCustomers(known, [], toPaidTimes(known, paymentTotals.data), today);
    }, [organizations, paymentTotals.data, today]);
    const period = useMemo(() => parsePeriod(new URLSearchParams(periodAddress), today), [periodAddress, today]);
    const counts = useMemo(() => countCustomers(customers, period, today), [customers, period, today]);
    const attentionCounts = countAttention({requests, counts: organizations && counts, support, arePaymentsKnown: paymentTotals.state === 'ready'});

    return {
        today, period, periodAddress, isShowingPayments, paymentTotals, paymentList, customers, counts, attention: getAttentionItems(attentionCounts),
        newMessageCount: attentionCounts.support ?? 0,
    };
}
