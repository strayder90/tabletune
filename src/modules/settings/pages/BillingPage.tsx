import {useState} from 'react';
import {Grid} from '@mui/material';

import CurrentBilling from '@modules/settings/components/CurrentBilling';
import PaymentSection from '@modules/settings/components/PaymentSection';
import PlanCard from '@modules/settings/components/PlanCard';
import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {usePlanUsage} from '@modules/settings/hooks/usePlanUsage';
import type {BillingPlan} from '@modules/settings/types';
import {findPlan} from '@modules/settings/utils/billing';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useOrganization, useOwnedOrganization} from '@/hooks/organizations.hooks';
import {useUser} from '@/hooks/users.hooks';

function BillingPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const profile = useUser(authUser?.uid);
    const organizationId = profile.data?.organizationId;
    const organization = useOrganization(organizationId);
    const ownedOrganization = useOwnedOrganization();
    const usage = usePlanUsage(organizationId);
    const [chosen, setChosen] = useState<BillingPlan>();
    // Until somebody clicks, the page shows what they asked for or have.
    const plan = chosen ?? findPlan(organization.data?.requestedPlan ?? organization.data?.plan ?? null) ?? BILLING_PLANS[0];

    return (
        <SettingsPageLayout
            wide
            title='Pricing'
            helper='Compare plans, request the one you want and review your usage.'
            isLoading={profile.isLoading || organization.isLoading}
            hasError={profile.isError || !profile.data || organization.isError}
            onRetry={() => {
                void profile.refetch();

                if (organizationId) void organization.refetch();
            }}
        >
            <Grid container spacing={2}>
                {BILLING_PLANS.map((option) => (
                    <Grid key={option.id} size={{xs: 12, md: 4}}>
                        <PlanCard plan={option} selected={option.id === plan.id} onSelect={() => setChosen(option)} />
                    </Grid>
                ))}
            </Grid>
            <PaymentSection plan={plan} usage={usage} organization={organization.data ?? null} isMainOwner={Boolean(ownedOrganization)} />
            <CurrentBilling organization={organization.data ?? null} plan={plan} usage={usage} />
        </SettingsPageLayout>
    );
}

export default BillingPage;
