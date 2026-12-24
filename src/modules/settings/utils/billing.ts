import dayjs from 'dayjs';

import {LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import type {BillingPlan, PlanLimit, PlanUsage} from '@modules/settings/types';
import type {Organization} from '@/types/firestore';

export const PLAN_LIMITS = Object.keys(LIMIT_LABELS) as PlanLimit[];

interface SubscriptionSummary {
    /** What the organization is on now. */
    plan: string;
    status: string;
    tone: 'success' | 'info' | 'warning' | 'error';
}

/** Puts the stored status into words. New organizations have none until somebody sets up their plan. */
export function describeSubscription(organization: Organization | null, now: Date = new Date()): SubscriptionSummary {
    switch (organization?.status) {
        case 'trial':
            return organization.trialEndsAt && dayjs(organization.trialEndsAt).isBefore(now)
                ? {plan: 'Free trial', status: 'Ended', tone: 'warning'}
                : {plan: 'Free trial', status: 'Trial', tone: 'info'};
        case 'active':
            return {plan: 'Full access', status: 'Active', tone: 'success'};
        case 'suspended':
            return {plan: 'Full access', status: 'Paused', tone: 'warning'};
        case 'cancelled':
            return {plan: 'No plan', status: 'Cancelled', tone: 'error'};
        default:
            return {plan: 'No plan yet', status: 'Not subscribed', tone: 'info'};
    }
}

/** Rounded up, so a day that has started still counts. */
export function daysLeft(until: string, now: Date = new Date()): number {
    return Math.max(0, Math.ceil(dayjs(until).diff(now, 'day', true)));
}

/** The limits of a plan that the current use already exceeds. */
export function exceededLimits({limits}: BillingPlan, usage: PlanUsage): PlanLimit[] {
    return PLAN_LIMITS.filter((key) => {
        const limit = limits[key];

        return limit !== null && (usage[key] ?? 0) > limit;
    });
}
