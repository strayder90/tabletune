import {Navigate, Outlet, useLocation} from 'react-router-dom';

import {selectIsOnboardingComplete} from '@redux/venue/venueSelectors';
import {useAppSelector} from '@redux/hooks';

function OnboardingGuard() {
    const location = useLocation();
    const isOnboardingComplete = useAppSelector(selectIsOnboardingComplete);

    if (!isOnboardingComplete) {
        return <Navigate to='/onboarding' replace state={{from: location}} />;
    }

    return <Outlet />;
}

export default OnboardingGuard;
