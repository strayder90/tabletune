import {Button, Typography} from '@mui/material';

import DetailsDialog from '@modules/app/components/DetailsDialog';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import TableReservationCard from '@modules/reservations/schedule/components/TableReservationCard';
import {detailCloseButtonSx} from '@modules/reservations/styles/reservationDetails.styles';
import {formButtonSx} from '@utils/mui/formButtonSx';
import type {GuestProfile, ScheduleReservation} from '@/types/firestore';

interface TableReservationsDialogProps {
    tableLabel: string;
    bookings: ScheduleReservation[];
    /** What guests come for when that is not the business of the page. */
    bookedFor?: (booking: ScheduleReservation) => string | undefined;
    guests: GuestProfile[];
    timeZone: string;
    canUpdate: boolean;
    pending: boolean;
    error: string;
    errorRevision: number;
    onErrorClose: () => void;
    onEdit: (reservationId: string) => void;
    onCheckIn: (reservationId: string) => void;
    onFree: (booking: ScheduleReservation) => void;
    /** Books the table once more. */
    onAdd?: () => void;
    onClose: () => void;
}

/** Everything booked at one table, in the order the guests come. */
function TableReservationsDialog({
    tableLabel, bookings, bookedFor, guests, timeZone, canUpdate, pending, error, errorRevision, onErrorClose, onEdit, onCheckIn, onFree,
    onAdd, onClose,
}: TableReservationsDialogProps) {
    return (
        <DetailsDialog
            open
            title={`Table ${tableLabel}`}
            busy={pending}
            onClose={onClose}
            actions={(
                <>
                    {onAdd && <Button onClick={onAdd} disabled={pending} variant='outlined' size='small' sx={{...formButtonSx, px: 2, mr: 'auto'}}>Add reservation</Button>}
                    <Button onClick={onClose} disabled={pending} variant='outlined' size='small' sx={{...detailCloseButtonSx, px: 3}}>Close</Button>
                </>
            )}
        >
            {error && <ErrorBanner message={error} onClose={onErrorClose} resetKey={errorRevision} />}
            {!bookings.length && <Typography variant='body2' color='text.secondary'>No active reservations for this service date.</Typography>}
            {bookings.map((booking) => (
                <TableReservationCard key={booking.id} booking={booking} guest={guests.find(({id}) => id === booking.guestId)}
                    purpose={bookedFor?.(booking)} timeZone={timeZone} canUpdate={canUpdate} pending={pending}
                    onEdit={() => onEdit(booking.id)} onCheckIn={() => onCheckIn(booking.id)} onFree={() => onFree(booking)} />
            ))}
        </DetailsDialog>
    );
}

export default TableReservationsDialog;
