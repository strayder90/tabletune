import AppBanner from '@modules/app/components/AppBanner';
import {LIMIT_LABELS} from '@modules/settings/constants/billingPlans';
import type {BillingPlan, PlanUsage} from '@modules/settings/types';
import {exceededLimits} from '@modules/settings/utils/billing';

interface PlanLimitWarningProps {
    plan: BillingPlan;
    usage: PlanUsage;
}

/** Tells an owner that the plan is too small for what they already have. */
function PlanLimitWarning({plan, usage}: PlanLimitWarningProps) {
    const exceeded = exceededLimits(plan, usage);

    if (exceeded.length === 0) return null;

    return (
        <AppBanner severity='warning'>
            You already use more than {plan.name} includes: {exceeded
                .map((key) => `${usage[key]} ${LIMIT_LABELS[key].toLowerCase()} (${plan.limits[key]} included)`)
                .join(', ')}.
        </AppBanner>
    );
}

export default PlanLimitWarning;
