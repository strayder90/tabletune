import {AlertTitle} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {findPlan} from '@modules/settings/utils/billing';
import type {Organization} from '@/types/firestore';
import {formatDateMedium} from '@/utils/date-utils';

interface PlanRequestedBannerProps {
    organization: Pick<Organization, 'requestedPlan' | 'planRequestedAt'>;
}

/** Shows nothing unless a request waits for an answer. */
function PlanRequestedBanner({organization: {requestedPlan, planRequestedAt}}: PlanRequestedBannerProps) {
    const plan = findPlan(requestedPlan);

    if (!plan) return null;

    return (
        <AppBanner severity='info'>
            <AlertTitle>We have your request for {plan.name}</AlertTitle>
            {planRequestedAt && `Sent on ${formatDateMedium(planRequestedAt)}. `}We&apos;ll turn it on for your whole team and contact you about the payment.
        </AppBanner>
    );
}

export default PlanRequestedBanner;
