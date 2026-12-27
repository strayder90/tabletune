import {AlertTitle} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import {useOwnedOrganization, useTrialDaysLeft} from '@/hooks/organizations.hooks';
import {countDays, LOCK_TIME, TRIAL_WARNING_DAYS} from '@/utils/organizationAccess';

/** Warns the owner on the Overview during the last days of the free trial. */
function TrialEndingNotice() {
    const days = useTrialDaysLeft();

    const hasRequest = Boolean(useOwnedOrganization()?.requestedPlan);

    if (days === null || days > TRIAL_WARNING_DAYS) return null;

    if (hasRequest) return <AppBanner severity='info'>We have your request for a plan and will turn it on for your whole team.</AppBanner>;

    return (
        <AppBanner severity='warning' action={<BannerLinkButton to='/admin/settings/pricing' capability='roles.manage'>See plans</BannerLinkButton>}>
            <AlertTitle>{days > 0 ? `Your free trial ends in ${countDays(days)}` : 'Your free trial has ended'}</AlertTitle>
            {days > 0 ? 'Choose a plan to keep using TableTune.' : `TableTune locks at ${LOCK_TIME}. Choose a plan to go on.`}
        </AppBanner>
    );
}

export default TrialEndingNotice;
