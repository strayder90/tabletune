import {Box, Button, Stack, Typography} from '@mui/material';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';

import CardFrame from '@modules/app/components/CardFrame';
import DetailRow from '@modules/app/components/DetailRow';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import ReservationTagChip from '@modules/reservations/components/ReservationTagChip';
import {guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import {detailCheckInButtonSx, detailCloseButtonSx} from '@modules/reservations/styles/reservationDetails.styles';
import {reservationStatusStyle} from '@modules/reservations/types';
import {formButtonSx} from '@utils/mui/formButtonSx';
import {instantToVenueParts} from '@/utils/venue-time';
import type {GuestName, ScheduleReservation} from '@/types/firestore';

interface TableReservationCardProps {
    booking: ScheduleReservation;
    guest?: GuestName;
    phoneNumber?: string | null;
    /** What the guests come for when that is not the business of the page. */
    purpose?: string;
    timeZone: string;
    canUpdate: boolean;
    pending: boolean;
    onEdit: () => void;
    onCheckIn: () => void;
    onFree: () => void;
}

function bookingTime(booking: ScheduleReservation, timeZone: string): string {
    if (booking.bookingType !== 'service') return booking.time;

    const start = instantToVenueParts(booking.startsAt, timeZone).time;

    return booking.endsAt ? `${start} – ${instantToVenueParts(booking.endsAt, timeZone).time}` : start;
}

/** One reservation of a table, with the steps staff take while the guests come and go. */
function TableReservationCard({booking, guest, phoneNumber, purpose, timeZone, canUpdate, pending, onEdit, onCheckIn, onFree}: TableReservationCardProps) {
    const bookingType = booking.bookingType === 'service' ? 'service' : 'event';

    return (
        <CardFrame accentColor={reservationStatusStyle(booking.status, bookingType).dot}>
            <Typography component='h3' sx={{fontSize: '1.2rem', fontWeight: 700, overflowWrap: 'anywhere'}}>{guestDisplayName(guest)}</Typography>
            <Box sx={{py: 0.75, borderTop: 1, borderBottom: canUpdate ? 1 : 0, borderColor: 'divider'}}>
                {purpose && <DetailRow label='Booked for' Icon={EventOutlined}>{purpose}</DetailRow>}
                <DetailRow label='Time' Icon={AccessTimeOutlined}>{bookingTime(booking, timeZone)}</DetailRow>
                <DetailRow label='Party Size' Icon={PeopleOutlined}>{`${booking.guestsCount} Guest${booking.guestsCount !== 1 ? 's' : ''}`}</DetailRow>
                {phoneNumber && <DetailRow label='Phone' Icon={PhoneOutlined}>{phoneNumber}</DetailRow>}
                {booking.tag && <DetailRow label='Tag' Icon={LocalOfferOutlined}><ReservationTagChip tag={booking.tag} /></DetailRow>}
                {booking.notes && <DetailRow label='Notes' Icon={NotesOutlined}>{booking.notes}</DetailRow>}
                <DetailRow label='Status' Icon={CheckCircleOutlined}><ReservationStatusPill status={booking.status} bookingType={bookingType} /></DetailRow>
            </Box>
            {canUpdate && (
                <Stack direction='row' useFlexGap spacing={1}>
                    <Button variant='outlined' color='warning' size='small' disabled={pending} startIcon={<EditOutlined />} onClick={onEdit}
                        sx={{...formButtonSx, px: {xs: 1, sm: 2}, mr: 'auto'}}>Edit</Button>
                    <Button variant='outlined' size='small' disabled={pending} onClick={onFree}
                        sx={{...detailCloseButtonSx, minWidth: {xs: 70, sm: 80}, px: {xs: 1, sm: 2}}}>Free</Button>
                    {booking.status !== 'checked_in' && (
                        <Button variant='outlined' color='success' size='small' disabled={pending} startIcon={<CheckCircleOutlined />} onClick={onCheckIn}
                            sx={{...detailCheckInButtonSx, px: {xs: 1, sm: 2}}}>Check</Button>
                    )}
                </Stack>
            )}
        </CardFrame>
    );
}

export default TableReservationCard;
