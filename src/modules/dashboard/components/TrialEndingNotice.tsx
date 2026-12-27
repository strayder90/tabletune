import {AlertTitle} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import BannerLinkButton from '@modules/app/components/BannerLinkButton';
import {useTrialDaysLeft} from '@/hooks/organizations.hooks';
import {countDays, TRIAL_WARNING_DAYS} from '@/utils/organizationAccess';

/** Warns the owner on the Overview during the last days of the free trial. */
function TrialEndingNotice() {
    const days = useTrialDaysLeft();

    if (days === null || days > TRIAL_WARNING_DAYS) return null;

    return (
        <AppBanner severity='warning' action={<BannerLinkButton to='/admin/settings/pricing' capability='roles.manage'>See plans</BannerLinkButton>}>
            <AlertTitle>{days > 0 ? `Your free trial ends in ${countDays(days)}` : 'Your free trial has ended'}</AlertTitle>
            Choose a plan to keep using TableTune.
        </AppBanner>
    );
}

export default TrialEndingNotice;
