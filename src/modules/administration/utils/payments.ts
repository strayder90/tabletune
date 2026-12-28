import dayjs from 'dayjs';

import type {Customer, PaymentStatus} from '@modules/administration/types';
import {formatEuros, getBillingPeriod} from '@modules/settings/utils/billing';
import type {BillingPeriod, Payment} from '@/types/firestore';
import {formatDateMedium} from '@/utils/date-utils';

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {paid: 'Paid', pending: 'Pending', overdue: 'Overdue'};

/** The palette colour of each status. */
export const PAYMENT_TONES = {paid: 'success', pending: 'warning', overdue: 'error'} as const satisfies Record<PaymentStatus, string>;

/** The end of the last period that is paid. */
function getPaidUntil(payments: readonly Payment[]): string | null {
    return payments.map(({paidUntil}) => paidUntil).toSorted().at(-1) ?? null;
}

/** Follows from the payments and the clock. `null` for a customer without a plan, who owes nothing, and while the payments are unknown. */
export function getPaymentStatus({organization, payments}: Pick<Customer, 'organization' | 'payments'>, now: Date): PaymentStatus | null {
    if (!payments) return null;

    const paidUntil = getPaidUntil(payments);

    if (!paidUntil) return organization.status === 'active' ? 'pending' : null;

    return new Date(paidUntil) > now ? 'paid' : 'overdue';
}

export function describePaymentStatus(status: PaymentStatus, payments: readonly Payment[]): string {
    if (status === 'pending') return 'no payment yet';

    return `${status === 'paid' ? 'until' : 'since'} ${formatDateMedium(getPaidUntil(payments))}`;
}

/** How they pay for the plan they have. While a request waits, the stored period is the requested one, so the last payment tells. */
export function getCurrentPeriod({organization, payments = []}: Pick<Customer, 'organization' | 'payments'>): BillingPeriod {
    if (!organization.requestedPlan) return getBillingPeriod(organization);

    const last = payments.toSorted((a, b) => b.paidAt.localeCompare(a.paidAt))[0];

    return last?.months === 12 ? 'annual' : 'monthly';
}

/** Whoever pays early loses nothing: the new period begins where the last one ends. After a gap it begins with the payment. */
export function getNextPaidUntil(payments: readonly Payment[], paidAt: string, months: number): string {
    const paidUntil = getPaidUntil(payments);
    const start = paidUntil && new Date(paidUntil) > new Date(paidAt) ? paidUntil : paidAt;

    return dayjs(start).add(months, 'month').toISOString();
}

export function formatMonths(months: number): string {
    return `${months} ${months === 1 ? 'month' : 'months'}`;
}

export function formatPayment({amount, months}: Pick<Payment, 'amount' | 'months'>): string {
    return `${formatEuros(amount)} · ${formatMonths(months)}`;
}
