import {useLocation, useNavigate} from 'react-router-dom';

import type {FloorLevel} from '@/utils/floorLevels';

/** Keep the selected level in the URL so table links and browser history retain context. */
export function useOperationalFloorLevel(hasSecondLevel: boolean, targetLevel?: FloorLevel) {
    const location = useLocation();
    const navigate = useNavigate();
    const params = new URLSearchParams(location.search);
    const requested = params.get('level');
    const level: FloorLevel = !hasSecondLevel ? 1 : requested === '2' ? 2 : requested === '1' ? 1 : targetLevel ?? 1;

    function setLevel(next: FloorLevel) {
        params.set('level', String(next));
        navigate({pathname: location.pathname, search: '?' + params.toString(), hash: location.hash},
            {replace: true, state: location.state});
    }

    return {level, setLevel};
}
