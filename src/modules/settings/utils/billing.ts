import {BILLING_PLANS, LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import type {BillingPlan, PlanLimit, PlanUsage} from '@modules/settings/types';
import type {BillingPeriod, Organization, PlanId} from '@/types/firestore';
import {getOrganizationAccess} from '@/utils/organizationAccess';

export const PLAN_LIMITS = Object.keys(LIMIT_LABELS) as PlanLimit[];

export function findPlan(id: PlanId | null): BillingPlan | undefined {
    return BILLING_PLANS.find((plan) => plan.id === id);
}

/** Such as "€1,499" or "€49.50". */
export function formatEuros(amount: number): string {
    return `€${amount.toLocaleString('en-US', {minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2})}`;
}

export function getPrice({monthlyPrice, annualPrice}: BillingPlan, period: BillingPeriod): number {
    return period === 'annual' ? annualPrice : monthlyPrice;
}

/** Such as "€139 per month". */
export function describePrice(plan: BillingPlan, period: BillingPeriod): string {
    return `${formatEuros(getPrice(plan, period))} per ${period === 'annual' ? 'year' : 'month'}`;
}

/** What somebody keeps who pays for a year at once. */
export function getAnnualSaving({monthlyPrice, annualPrice}: BillingPlan): number {
    return monthlyPrice * 12 - annualPrice;
}

/** Of the requested plan while a request waits, else of the plan they have. */
export function getBillingPeriod(organization: Pick<Organization, 'billingPeriod'> | null | undefined): BillingPeriod {
    return organization?.billingPeriod ?? 'monthly';
}

interface SubscriptionSummary {
    /** What the organization is on now. */
    plan: string;
    status: string;
    tone: 'success' | 'info' | 'warning';
}

/** Puts the stored status into words. Organizations from before the free trial have no record. */
export function describeSubscription(organization: Organization | null, now: Date = new Date()): SubscriptionSummary {
    if (!organization) return {plan: 'No plan yet', status: 'Not subscribed', tone: 'info'};

    const chosen = findPlan(organization.plan);
    const plan = chosen?.name ?? (organization.status === 'trial' ? 'Free trial' : 'Full access');

    switch (getOrganizationAccess(organization, now)) {
        case 'trial':
            return {plan, status: 'Trial', tone: 'info'};
        case 'ended':
            return {plan, status: 'Ended', tone: 'warning'};
        case 'active':
            return {plan, status: 'Active', tone: 'success'};
        case 'paused':
            return {plan, status: 'Paused', tone: 'warning'};
    }
}

/** Such as "2 venues · 1 user · 3 floor plans". A number that isn't read yet shows as a dash. */
export function describeUsage(usage: PlanUsage): string {
    return PLAN_LIMITS.map((key) => {
        const plural = LIMIT_LABELS[key].toLowerCase();

        return `${usage[key] ?? '—'} ${usage[key] === 1 ? plural.replace(/s$/, '') : plural}`;
    }).join(' · ');
}

/** The limits of a plan that the current use already exceeds. */
export function exceededLimits({limits}: BillingPlan, usage: PlanUsage): PlanLimit[] {
    return PLAN_LIMITS.filter((key) => (usage[key] ?? 0) > limits[key]);
}
