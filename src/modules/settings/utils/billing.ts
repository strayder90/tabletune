import {BILLING_PLANS, LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import type {BillingPlan, PlanLimit, PlanUsage} from '@modules/settings/types';
import type {Organization, PlanId} from '@/types/firestore';
import {getOrganizationAccess} from '@/utils/organizationAccess';

export const PLAN_LIMITS = Object.keys(LIMIT_LABELS) as PlanLimit[];

export function findPlan(id: PlanId | null): BillingPlan | undefined {
    return BILLING_PLANS.find((plan) => plan.id === id);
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

/** The limits of a plan that the current use already exceeds. */
export function exceededLimits({limits}: BillingPlan, usage: PlanUsage): PlanLimit[] {
    return PLAN_LIMITS.filter((key) => (usage[key] ?? 0) > limits[key]);
}
