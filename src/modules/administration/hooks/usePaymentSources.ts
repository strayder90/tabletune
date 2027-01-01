import {useMemo, useState} from 'react';

import {useAllPayments, usePaymentSummary} from '@/hooks/administration.hooks';
import type {FirestoreServiceError} from '@/services/errors';
import type {CustomerPayments, Organization, PaymentSummary} from '@/types/firestore';
import {summarizePayments} from '@/utils/paymentSummary';

/** Without a summary every customer on a plan costs one read. Up to here nobody has to ask for that; beyond it the admin decides. */
export const MOST_READ_UNASKED = 100;

/** `idle` when they were not read, because there are many and nobody asked. */
export type LoadState = 'idle' | 'loading' | 'failed' | 'ready';

export interface PaymentSource<T = PaymentSummary> {
    state: LoadState;
    data: T | undefined;
    error: FirestoreServiceError | null;
    /** Reads it, also once more after a failure. */
    load: () => void;
}

interface PaymentNeeds {
    organizations: readonly Organization[] | undefined;
    /** The page is about nothing else, such as the list of everybody who is overdue. */
    isRequired: boolean;
    /** Each payment is shown, not only what they come to. */
    isListed: boolean;
}

/**
 * What everybody paid. The summary tells it for one read. While there is none, or it is out of date, all payments are read and added
 * up here in the same way. Either all of them or none: a sum of some payments must never look like the sum of all.
 */
export function usePaymentSources({organizations, isRequired, isListed}: PaymentNeeds): {totals: PaymentSource; list: PaymentSource<CustomerPayments[]>} {
    const [isWanted, setWanted] = useState(false);
    const summary = usePaymentSummary();
    const isMissing = summary.data === null;
    const isCheap = organizations !== undefined && organizations.filter(({status}) => status === 'active').length <= MOST_READ_UNASKED;

    // It stays on while the page is open: one customer more must not take the numbers away again.
    if (isMissing && !isWanted && (isRequired || isCheap)) setWanted(true);

    const isReading = isListed || (isMissing && isWanted);
    const all = useAllPayments(isReading);
    const totals = useMemo(
        () => summary.data ?? (isMissing && all.data ? summarizePayments(all.data) : undefined), [summary.data, isMissing, all.data]
    );
    const retryAll = () => { void all.refetch(); };
    const hasFailed = isMissing ? all.isError : summary.isError;

    return {
        totals: {
            state: totals ? 'ready' : hasFailed ? 'failed' : isMissing && !isReading && organizations ? 'idle' : 'loading',
            data: totals,
            error: isMissing ? all.error : summary.error,
            load: () => {
                if (!isMissing) void summary.refetch();
                else if (isReading) retryAll();
                else setWanted(true);
            },
        },
        list: {state: all.data ? 'ready' : all.isError ? 'failed' : 'loading', data: all.data, error: all.error, load: retryAll},
    };
}
