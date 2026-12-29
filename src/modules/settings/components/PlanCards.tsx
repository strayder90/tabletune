import {Box} from '@mui/material';

import PlanCard from '@modules/settings/components/PlanCard';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import type {BillingPlan} from '@modules/settings/types';
import type {BillingPeriod, PlanId} from '@/types/firestore';

interface PlanCardsProps {
    period: BillingPeriod;
    selectedId?: PlanId;
    /** The plan that waits for an answer. */
    requestedId?: PlanId | null;
    onSelect: (plan: BillingPlan) => void;
}

/** All plans next to each other, as on the website. */
function PlanCards({period, selectedId, requestedId, onSelect}: PlanCardsProps) {
    return (
        <Box sx={{display: 'grid', gap: {xs: '32px', md: '0 20px'}, gridTemplateColumns: {md: 'repeat(3, minmax(0, 1fr))'}, pt: 1.5}}>
            {BILLING_PLANS.map((plan) => (
                <PlanCard
                    key={plan.id}
                    plan={plan}
                    period={period}
                    selected={plan.id === selectedId}
                    isRequested={plan.id === requestedId}
                    onSelect={() => onSelect(plan)}
                />
            ))}
        </Box>
    );
}

export default PlanCards;
