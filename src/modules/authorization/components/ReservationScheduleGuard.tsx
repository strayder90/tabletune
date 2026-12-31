import {Navigate, Outlet, useLocation} from 'react-router-dom';
import {Button} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import {useReservationMode} from '@/hooks/useReservationMode';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';

function ReservationScheduleGuard() {
    const {hasDayToDay, canOpenSchedule, isResolved, error, retry} = useReservationMode();
    const {pathname} = useLocation();
    const {can} = usePermissionGate();
    // Someone may have only one of the two permissions; never send them to a page they cannot open.
    const reservationsOrHome = can('reservations', PermissionAction.READ) ? '/operations/reservations' : '/dashboard';

    if (error) return <AppBanner severity='error' sx={{m: 2}} action={<Button onClick={retry}>Retry</Button>}>Unable to load venue reservation settings.</AppBanner>;

    if (!isResolved && !canOpenSchedule) return <LoadingSpinner />;

    if (!canOpenSchedule) return <Navigate to={reservationsOrHome} replace />;

    // Without a day-to-day business there are no restaurant bookings to show on a floor.
    if (!hasDayToDay && pathname.startsWith('/operations/reservations/floor')) {
        return <Navigate to={can('schedule', PermissionAction.READ) ? '/operations/schedule' : reservationsOrHome} replace />;
    }

    return <Outlet />;
}

export default ReservationScheduleGuard;
