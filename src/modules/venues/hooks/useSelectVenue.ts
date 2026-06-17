import {useNavigate} from 'react-router-dom';

import {useAppDispatch} from '@redux/hooks';
import {selectVenue} from '@redux/venue/VenueSlice';

// eslint-disable-next-line no-unused-vars -- type annotation parameter
type SelectVenueHandler = (id: string) => void;

/**
 * Selects a venue and navigates to dashboard.
 */
export function useSelectVenue(): SelectVenueHandler {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();

    return (id: string): void => {
        dispatch(selectVenue(id));
        navigate('/dashboard', { replace: true });
    };
}
