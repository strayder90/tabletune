import AppBanner from '@modules/app/components/AppBanner';
import {useTrialDaysLeft} from '@/hooks/organizations.hooks';
import {countDays, TRIAL_WARNING_DAYS} from '@/utils/organizationAccess';

/** The free days left, for the owner. Stands in the sidebar above the language and Log Out. */
function TrialStatus() {
    const days = useTrialDaysLeft();

    if (days === null) return null;

    return (
        <AppBanner severity={days > TRIAL_WARNING_DAYS ? 'info' : 'warning'} sx={{mb: 1.75, py: 0.25}}>
            Free trial: {days > 0 ? `${countDays(days)} left` : 'ended'}
        </AppBanner>
    );
}

export default TrialStatus;
