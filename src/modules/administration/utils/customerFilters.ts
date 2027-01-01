import type {Customer, PaymentStatus} from '@modules/administration/types';
import {needsWelcome} from '@modules/administration/utils/customers';
import {PAYMENT_LABELS} from '@modules/administration/utils/payments';
import {countDays, daysLeft, getTrialDaysLeft, getTrialEnd} from '@/utils/organizationAccess';
import type {OrganizationAccess} from '@/utils/organizationAccess';

/** What the list of customers is narrowed to. It stands in the address, so a number on the Overview can open exactly its customers. */
export interface CustomerFilters {
    access: OrganizationAccess | null;
    /** Only trials that run: the free days begin with the first login. */
    started: 'yes' | null;
    payment: PaymentStatus | null;
    /** In days from now. */
    trialEnding: number | null;
    renewingWithin: number | null;
    welcome: 'pending' | null;
}

/** How far ahead the Overview looks. */
export const TRIAL_ENDING_DAYS = 7;
export const RENEWAL_DAYS = 30;

const MOST_DAYS = 366;
const ACCESS: readonly OrganizationAccess[] = ['trial', 'active', 'ended', 'paused'];
const PAYMENT: readonly PaymentStatus[] = ['paid', 'pending', 'overdue'];

const findKnown = <T extends string>(known: readonly T[], value: string | null): T | null => known.find((item) => item === value) ?? null;

function parseDays(value: string | null): number | null {
    const days = value && /^\d{1,3}$/.test(value) ? Number(value) : 0;

    return days >= 1 && days <= MOST_DAYS ? days : null;
}

/** Whatever makes no sense in the address filters nothing. */
export function parseCustomerFilters(params: URLSearchParams): CustomerFilters {
    return {
        access: findKnown(ACCESS, params.get('access')),
        started: findKnown(['yes'] as const, params.get('started')),
        payment: findKnown(PAYMENT, params.get('payment')),
        trialEnding: parseDays(params.get('trialEnding')),
        renewingWithin: parseDays(params.get('renewingWithin')),
        welcome: findKnown(['pending'] as const, params.get('welcome')),
    };
}

/** The address of the list with these filters. */
export function getCustomersPath(filters: Partial<CustomerFilters>, search: string = ''): string {
    const params = new URLSearchParams();

    for (const [name, value] of Object.entries({...filters, search})) {
        if (value) params.set(name, String(value));
    }

    return `/administration/customers${params.size ? `?${params}` : ''}`;
}

/** Only these need to know what everybody paid. */
export function needsPayments({payment, renewingWithin}: CustomerFilters): boolean {
    return payment !== null || renewingWithin !== null;
}

/** A trial that runs now and ends soon. One that has not begun has no end, and one that is paused ends nobody's work. */
export function isTrialEnding({access, organization}: Pick<Customer, 'access' | 'organization'>, days: number, now: Date): boolean {
    const left = access === 'trial' ? getTrialDaysLeft(organization, now) : null;

    return left !== null && left <= days;
}

/** Their paid time goes on and ends soon. `false` also while nobody knows what they paid. */
export function isRenewingWithin({access, paymentStatus, paidUntil}: Customer, days: number, now: Date): boolean {
    if (access !== 'active' || paymentStatus !== 'paid' || !paidUntil) return false;

    return daysLeft(paidUntil, now) <= days;
}

function byDate(getDate: (customer: Customer) => string | null) {
    return (a: Customer, b: Customer) => (getDate(a) ?? '').localeCompare(getDate(b) ?? '');
}

export const byPaidUntil = byDate(({paidUntil}) => paidUntil ?? null);
const byTrialEnd = byDate(({organization}) => getTrialEnd(organization));

/** Whoever needs an answer first comes first. Without such a filter the order stays. */
export function applyCustomerFilters(customers: readonly Customer[], filters: CustomerFilters, now: Date): Customer[] {
    const {access, started, payment, trialEnding, renewingWithin, welcome} = filters;
    const found = customers.filter((customer) => (!access || customer.access === access)
        && (!started || (customer.access === 'trial' && Boolean(customer.organization.trialStartedAt)))
        && (!payment || customer.paymentStatus === payment)
        && (!trialEnding || isTrialEnding(customer, trialEnding, now))
        && (!renewingWithin || isRenewingWithin(customer, renewingWithin, now))
        && (!welcome || needsWelcome(customer)));

    if (renewingWithin || payment === 'overdue') return found.sort(byPaidUntil);

    return trialEnding ? found.sort(byTrialEnd) : found;
}

/** The filters that no card above the list shows, in words. */
export function describeFilters({started, payment, trialEnding, renewingWithin, welcome}: CustomerFilters): {name: keyof CustomerFilters; label: string}[] {
    return [
        ...(started ? [{name: 'started' as const, label: 'Trial has begun'}] : []),
        ...(payment ? [{name: 'payment' as const, label: `Payment: ${PAYMENT_LABELS[payment]}`}] : []),
        ...(trialEnding ? [{name: 'trialEnding' as const, label: `Trial ends within ${countDays(trialEnding)}`}] : []),
        ...(renewingWithin ? [{name: 'renewingWithin' as const, label: `Paid time ends within ${countDays(renewingWithin)}`}] : []),
        ...(welcome ? [{name: 'welcome' as const, label: 'Welcome email pending'}] : []),
    ];
}
