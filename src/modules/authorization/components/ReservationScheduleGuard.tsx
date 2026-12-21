import {Navigate, Outlet, useLocation} from 'react-router-dom';
import {Alert, Button} from '@mui/material';

import {useReservationMode} from '@/hooks/useReservationMode';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';

function ReservationScheduleGuard() {
    const {activeEvent, canOpenSchedule, isResolved, error, retry} = useReservationMode();
    const {pathname} = useLocation();

    if (error) return <Alert severity='error' action={<Button onClick={retry}>Retry</Button>}>Unable to load venue reservation settings.</Alert>;

    if (!isResolved) return <LoadingSpinner />;

    if (!canOpenSchedule) return <Navigate to='/operations/reservations' replace />;

    // Restaurant floor routes must not expose service bookings while an event is active.
    if (activeEvent && pathname.startsWith('/operations/reservations/floor')) {
        return <Navigate to='/operations/reservations/schedule' replace />;
    }

    return <Outlet />;
}

export default ReservationScheduleGuard;
