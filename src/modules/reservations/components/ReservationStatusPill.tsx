import StatusPill from '@modules/app/components/StatusPill';
import {reservationStatusStyle} from '@modules/reservations/types';

interface ReservationStatusPillProps {
    status: string;
    bookingType?: 'event' | 'service';
}

function ReservationStatusPill({status, bookingType}: ReservationStatusPillProps) {
    const {dot, label} = reservationStatusStyle(status, bookingType);

    return <StatusPill label={label} color={dot} />;
}

export default ReservationStatusPill;
