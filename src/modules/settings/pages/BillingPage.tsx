import {useState} from 'react';
import {Grid} from '@mui/material';

import CurrentBilling from '@modules/settings/components/CurrentBilling';
import PaymentSection from '@modules/settings/components/PaymentSection';
import PlanCard from '@modules/settings/components/PlanCard';
import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import type {PlanUsage} from '@modules/settings/types';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useFloorMapCount} from '@/hooks/floorMaps.hooks';
import {useOrganization} from '@/hooks/organizations.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';

function BillingPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const profile = useUser(authUser?.uid);
    const organizationId = profile.data?.organizationId;
    const organization = useOrganization(organizationId);
    const {data: users} = useUsersByOrganization(organizationId);
    const {venues, venuesResolved} = useActiveVenue();
    const floorPlans = useFloorMapCount(venuesResolved ? venues : undefined);
    const [plan, setPlan] = useState(BILLING_PLANS[0]);

    const usage: PlanUsage = {
        venues: venuesResolved ? venues.length : undefined,
        users: users?.length,
        floorPlans,
    };

    return (
        <SettingsPageLayout
            wide
            title='Pricing'
            helper='Compare plans, choose a payment method and review your usage.'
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
                        <PlanCard plan={option} selected={option.id === plan.id} onSelect={() => setPlan(option)} />
                    </Grid>
                ))}
            </Grid>
            {/* The key drops the notice about the plan chosen before. */}
            <PaymentSection key={plan.id} plan={plan} usage={usage} />
            <CurrentBilling organization={organization.data ?? null} plan={plan} usage={usage} />
        </SettingsPageLayout>
    );
}

export default BillingPage;
