import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import type {Organization} from '@/types/firestore';

export interface UserLimit {
    planName: string;
    limit: number;
}

/**
 * How many users the plan includes. The free trial compares with the smallest plan, as Billing does. `null` with full access and for
 * organizations from before the plans: nothing limits them.
 */
export function getUserLimit(organization: Pick<Organization, 'plan' | 'status'> | null | undefined): UserLimit | null {
    if (!organization || (!organization.plan && organization.status !== 'trial')) return null;
    const plan = BILLING_PLANS.find(({id}) => id === organization.plan) ?? BILLING_PLANS[0]!;

    return {planName: plan.name, limit: plan.limits.users};
}
