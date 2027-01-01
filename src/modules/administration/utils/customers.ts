import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {formatEuros, getPrice} from '@modules/settings/utils/billing';
import type {Customer, CustomerAction} from '@modules/administration/types';
import {getPaymentStatus} from '@modules/administration/utils/payments';
import type {PaidTime} from '@modules/administration/utils/payments';
import type {AppUser, BillingPeriod, CustomerPayments, Organization, PlanId} from '@/types/firestore';
import {countDays, getOrganizationAccess, getTrialDaysLeft, getTrialEnd} from '@/utils/organizationAccess';
import type {OrganizationAccess} from '@/utils/organizationAccess';
import {getPaidUntil} from '@/utils/paymentSummary';

const NOTHING = '—';

export const ACCESS_LABELS: Record<OrganizationAccess, string> = {trial: 'Trial', active: 'Active', ended: 'Ended', paused: 'Paused'};

export function getPlan(id: PlanId) {
    return BILLING_PLANS.find((plan) => plan.id === id)!;
}

/** Such as "€139 / month". An organization from before there was a choice has no period, and pays monthly. */
export function formatPlanPrice(id: PlanId, period: BillingPeriod | null = 'monthly'): string {
    return `${formatEuros(getPrice(getPlan(id), period ?? 'monthly'))} / ${period === 'annual' ? 'year' : 'month'}`;
}

function describeAccess(organization: Organization, access: OrganizationAccess, now: Date): string {
    if (access === 'paused') return 'Paused by you';

    if (access === 'active') return 'No end date';

    const end = getTrialEnd(organization);

    if (!end) return 'Starts with the first login';

    if (access === 'trial') return `${countDays(getTrialDaysLeft(organization, now) ?? 0)} left`;

    const daysAgo = Math.floor((now.getTime() - new Date(end).getTime()) / (24 * 60 * 60 * 1000));

    return daysAgo === 0 ? 'Ended today' : `Ended ${countDays(daysAgo)} ago`;
}

/** Joins every organization with its owner and its payments as far as those are loaded, the newest customer first. */
export function toCustomers(
    organizations: readonly Organization[], owners: readonly AppUser[], payments: readonly (CustomerPayments | PaidTime)[], now: Date = new Date()
): Customer[] {
    // People write their own profile, so its email can be anything. It must not break the page for everybody.
    const ownersById = new Map(owners.map((owner) => [owner.id, typeof owner.email === 'string' ? owner : {...owner, email: ''}]));
    const paymentsById = new Map(payments.map((known) => [known.id, known]));

    return organizations.toSorted((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).map((organization) => {
        const owner = ownersById.get(organization.ownerId);
        const access = getOrganizationAccess(organization, now);
        const {plan, requestedPlan} = organization;
        const known = paymentsById.get(organization.id);
        const entries = known && 'entries' in known ? known.entries : undefined;
        const paidUntil = known && ('entries' in known ? getPaidUntil(known.entries) : known.paidUntil);

        return {
            organization, owner, access,
            ownerName: owner ? `${owner.firstName} ${owner.lastName}`.trim() : NOTHING,
            accessLabel: describeAccess(organization, access, now),
            planLabel: requestedPlan ? `${getPlan(requestedPlan).name} requested` : plan ? getPlan(plan).name : NOTHING,
            payments: entries,
            paidUntil,
            paymentStatus: getPaymentStatus({organization, paidUntil}, now),
        };
    });
}

/** By everything that is known without asking for the owners. */
export function findCustomersByName(customers: readonly Customer[], search: string): Customer[] {
    const text = search.trim().toLowerCase();

    return customers.filter(({organization: {name, slug}}) => [name, slug].some((value) => value.toLowerCase().includes(text)));
}

/** Also by the owner, as far as those are loaded. */
export function filterCustomers(customers: readonly Customer[], search: string): Customer[] {
    const text = search.trim().toLowerCase();

    return customers.filter(({organization: {name, slug}, ownerName, owner}) =>
        [name, slug, ownerName, owner?.email ?? ''].some((value) => value.toLowerCase().includes(text)));
}

/** Whoever asked first is answered first. */
export function getPlanRequests(customers: readonly Customer[]): Customer[] {
    return customers.filter(({organization}) => organization.requestedPlan)
        .toSorted((a, b) => (a.organization.planRequestedAt ?? '').localeCompare(b.organization.planRequestedAt ?? ''));
}

/** Whoever asked first has to be deleted first. */
export function getDeletionRequests(customers: readonly Customer[]): Customer[] {
    return customers.filter(({organization}) => organization.deletionRequestedAt)
        .toSorted((a, b) => a.organization.deletionRequestedAt!.localeCompare(b.organization.deletionRequestedAt!));
}

function hasNeverLoggedIn({status, trialStartedAt}: Organization): boolean {
    return status === 'trial' && !trialStartedAt;
}

/** Whoever has logged in found the way without the message, and a paused customer can't use what it explains. */
export function needsWelcome({access, organization}: Pick<Customer, 'access' | 'organization'>): boolean {
    return access === 'trial' && hasNeverLoggedIn(organization) && !organization.welcomeSentAt;
}

/** `null` for whoever never needed the message, such as a customer who logged in before it was sent. */
export function getWelcomeStatus(customer: Pick<Customer, 'access' | 'organization'>): 'sent' | 'pending' | null {
    if (customer.organization.welcomeSentAt) return 'sent';

    return needsWelcome(customer) ? 'pending' : null;
}

/** What makes sense for a customer now, with the most likely one last. */
export function getCustomerActions({access, owner, organization, paymentStatus}: Customer): CustomerAction[] {
    return [
        'delete',
        ...(owner && hasNeverLoggedIn(organization) ? ['sendPasswordEmail' as const] : []),
        ...(owner && hasNeverLoggedIn(organization) && !organization.welcomeSentAt ? ['welcome' as const] : []),
        access === 'paused' ? 'resume' : 'pause',
        ...(access === 'trial' || access === 'ended' ? ['extend' as const] : []),
        'activate',
        // Not while the paid time goes on, nor while nobody knows whether it does.
        ...(organization.status === 'active' && paymentStatus && paymentStatus !== 'paid' ? ['recordPayment' as const] : []),
    ];
}
