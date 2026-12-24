import {Outlet} from 'react-router-dom';

import VenueAccessGate from '@modules/authorization/components/VenueAccessGate';

/** Guards `/venues`, where team members pick their active venue too. */
function OnboardingGuard() {
    return <VenueAccessGate><Outlet /></VenueAccessGate>;
}

export default OnboardingGuard;
