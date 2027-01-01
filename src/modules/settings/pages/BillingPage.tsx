import {useState} from 'react';

import BillingPeriodSwitch from '@modules/settings/components/BillingPeriodSwitch';
import CurrentBilling from '@modules/settings/components/CurrentBilling';
import PaymentSection from '@modules/settings/components/PaymentSection';
import PlanCards from '@modules/settings/components/PlanCards';
import SettingsPageLayout from '@modules/settings/components/SettingsPageLayout';
import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {usePlanUsage} from '@modules/settings/hooks/usePlanUsage';
import type {BillingPlan} from '@modules/settings/types';
import {findPlan, getBillingPeriod} from '@modules/settings/utils/billing';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {useOrganization} from '@/hooks/organizations.hooks';
import {useUser} from '@/hooks/users.hooks';
import type {BillingPeriod} from '@/types/firestore';
import {toLoadError} from '@utils/errors/appError';

function BillingPage(): React.JSX.Element {
    const authUser = useAppSelector(selectUser);
    const profile = useUser(authUser?.uid);
    const organizationId = profile.data?.organizationId;
    const organization = useOrganization(organizationId);
    const usage = usePlanUsage(organizationId);
    const [chosen, setChosen] = useState<BillingPlan>();
    const [chosenPeriod, setChosenPeriod] = useState<BillingPeriod>();
    // Until somebody clicks, the page shows what they asked for or have.
    const plan = chosen ?? findPlan(organization.data?.requestedPlan ?? organization.data?.plan ?? null) ?? BILLING_PLANS[0];
    const period = chosenPeriod ?? getBillingPeriod(organization.data);

    return (
        <SettingsPageLayout
            wide
            title='Pricing'
            backTo='/dashboard'
            helper='Compare plans, request the one you want and review your usage.'
            isLoading={profile.isLoading || organization.isLoading}
            hasError={profile.isError || !profile.data || organization.isError}
            error={toLoadError(profile.error ?? organization.error, 'load-account')}
            onRetry={() => {
                void profile.refetch();

                if (organizationId) void organization.refetch();
            }}
        >
            <BillingPeriodSwitch value={period} onChange={setChosenPeriod} />
            <PlanCards period={period} selectedId={plan.id} onSelect={setChosen} />
            <PaymentSection plan={plan} period={period} usage={usage} organization={organization.data ?? null} />
            <CurrentBilling organization={organization.data ?? null} plan={plan} usage={usage} />
        </SettingsPageLayout>
    );
}

export default BillingPage;
