import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import type {Customer, CustomerAction} from '@modules/administration/types';
import type {AppUser, Organization, PlanId} from '@/types/firestore';
import {daysLeft, getOrganizationAccess, getTrialEnd} from '@/utils/organizationAccess';
import type {OrganizationAccess} from '@/utils/organizationAccess';

const NOTHING = '—';

export const ACCESS_LABELS: Record<OrganizationAccess, string> = {trial: 'Trial', active: 'Active', ended: 'Ended', paused: 'Paused'};

export function getPlan(id: PlanId) {
    return BILLING_PLANS.find((plan) => plan.id === id)!;
}

export function formatPlanPrice(id: PlanId): string {
    return `€${getPlan(id).monthlyPrice} / month`;
}

const countDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

function describeAccess(organization: Organization, access: OrganizationAccess, now: Date): string {
    if (access === 'paused') return 'Paused by you';

    if (access === 'active') return 'No end date';

    const end = getTrialEnd(organization);

    if (!end) return 'Starts with the first login';

    if (access === 'trial') return `${countDays(daysLeft(end, now))} left`;

    const daysAgo = Math.floor((now.getTime() - new Date(end).getTime()) / (24 * 60 * 60 * 1000));

    return daysAgo === 0 ? 'Ended today' : `Ended ${countDays(daysAgo)} ago`;
}

/** Joins every organization with its owner, the newest customer first. */
export function toCustomers(organizations: readonly Organization[], owners: readonly AppUser[], now: Date = new Date()): Customer[] {
    // People write their own profile, so its email can be anything. It must not break the page for everybody.
    const ownersById = new Map(owners.map((owner) => [owner.id, typeof owner.email === 'string' ? owner : {...owner, email: ''}]));

    return organizations.toSorted((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).map((organization) => {
        const owner = ownersById.get(organization.ownerId);
        const access = getOrganizationAccess(organization, now);
        const {plan, requestedPlan} = organization;

        return {
            organization, owner, access,
            ownerName: owner ? `${owner.firstName} ${owner.lastName}`.trim() : NOTHING,
            accessLabel: describeAccess(organization, access, now),
            planLabel: requestedPlan ? `${getPlan(requestedPlan).name} requested` : plan ? getPlan(plan).name : NOTHING,
        };
    });
}

export function filterCustomers(customers: readonly Customer[], search: string, access: OrganizationAccess | null): Customer[] {
    const text = search.trim().toLowerCase();

    return customers.filter((customer) => (!access || customer.access === access)
        && [customer.organization.name, customer.ownerName, customer.owner?.email ?? ''].some((value) => value.toLowerCase().includes(text)));
}

/** Whoever asked first is answered first. */
export function getPlanRequests(customers: readonly Customer[]): Customer[] {
    return customers.filter(({organization}) => organization.requestedPlan)
        .toSorted((a, b) => (a.organization.planRequestedAt ?? '').localeCompare(b.organization.planRequestedAt ?? ''));
}

/** What makes sense for a customer now, with the most likely one last. */
export function getCustomerActions({access, owner, organization}: Customer): CustomerAction[] {
    const hasNeverLoggedIn = organization.status === 'trial' && !organization.trialStartedAt;

    return [
        ...(owner && hasNeverLoggedIn ? ['sendPasswordEmail' as const] : []),
        access === 'paused' ? 'resume' : 'pause',
        ...(access === 'trial' || access === 'ended' ? ['extend' as const] : []),
        'activate',
    ];
}
