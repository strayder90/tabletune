import {Button, Stack, Typography} from '@mui/material';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';

import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import {guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import {detailCheckInButtonSx, detailCloseButtonSx} from '@modules/reservations/styles/reservationDetails.styles';
import {formButtonSx} from '@utils/mui/formButtonSx';
import {instantToVenueParts} from '@/utils/venue-time';
import type {GuestProfile, ScheduleReservation} from '@/types/firestore';

interface TableReservationsDialogProps {
    tableLabel: string;
    bookings: ScheduleReservation[];
    /** The event whose bookings can be among them. */
    eventName?: string;
    guests: GuestProfile[];
    timeZone: string;
    canUpdate: boolean;
    checkInPending: boolean;
    error: string;
    errorRevision: number;
    onErrorClose: () => void;
    onEdit: (reservationId: string) => void;
    onCheckIn: (reservationId: string) => void;
    /** Books a table without reservations. */
    onAdd?: () => void;
    onClose: () => void;
}

function bookingTime(booking: ScheduleReservation, timeZone: string): string {
    if (booking.bookingType !== 'service') return booking.time;

    const start = instantToVenueParts(booking.startsAt, timeZone).time;

    return booking.endsAt ? `${start} – ${instantToVenueParts(booking.endsAt, timeZone).time}` : start;
}

/** Everything booked at one table of the restaurant floor, for tables with no or several reservations. */
function TableReservationsDialog({
    tableLabel, bookings, eventName, guests, timeZone, canUpdate, checkInPending, error, errorRevision, onErrorClose, onEdit, onCheckIn,
    onAdd, onClose,
}: TableReservationsDialogProps) {
    return (
        <DetailsDialog
            open
            title={`Table ${tableLabel}`}
            closeLabel='Close'
            onClose={onClose}
            actions={(
                <>
                    {onAdd && !bookings.length && <Button onClick={onAdd} variant='outlined' size='small' sx={{...formButtonSx, px: 2, mr: 'auto'}}>Add reservation</Button>}
                    <Button onClick={onClose} variant='outlined' size='small' sx={{...detailCloseButtonSx, px: 3}}>Close</Button>
                </>
            )}
        >
            {error && <ErrorBanner message={error} onClose={onErrorClose} resetKey={errorRevision} />}
            {!bookings.length && <Typography variant='body2' color='text.secondary'>No active reservations for this service date.</Typography>}
            {bookings.map((booking) => (
                <DetailSection key={booking.id} title={guestDisplayName(guests.find((guest) => guest.id === booking.guestId))}>
                    {booking.bookingType !== 'service' && eventName && <DetailRow label='Booked for' Icon={EventOutlined}>{eventName}</DetailRow>}
                    <DetailRow label='Time' Icon={AccessTimeOutlined}>{bookingTime(booking, timeZone)}</DetailRow>
                    <DetailRow label='Party Size' Icon={PeopleOutlined}>{`${booking.guestsCount} Guest${booking.guestsCount !== 1 ? 's' : ''}`}</DetailRow>
                    <DetailRow label='Status' Icon={CheckCircleOutlined}>
                        <ReservationStatusPill status={booking.status} bookingType={booking.bookingType === 'service' ? 'service' : 'event'} />
                    </DetailRow>
                    {canUpdate && (
                        <Stack direction='row' spacing={1} sx={{justifyContent: 'flex-end', my: 0.5}}>
                            <Button variant='outlined' color='warning' size='small' sx={{...formButtonSx, px: 2}} onClick={() => onEdit(booking.id)}>Edit</Button>
                            {booking.status !== 'checked_in' && (
                                <Button
                                    variant='outlined'
                                    color='success'
                                    size='small'
                                    sx={{...detailCheckInButtonSx, px: 2}}
                                    disabled={checkInPending}
                                    onClick={() => onCheckIn(booking.id)}
                                >
                                    Check in
                                </Button>
                            )}
                        </Stack>
                    )}
                </DetailSection>
            ))}
        </DetailsDialog>
    );
}

export default TableReservationsDialog;
