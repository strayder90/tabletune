import {useState} from 'react';
import {alpha, Box, Button, ButtonBase, Stack, Typography} from '@mui/material';
import {EventBusyRounded, GroupRounded, SearchOffRounded, TableRestaurantOutlined} from '@mui/icons-material';

import CardMeta from '@modules/app/components/CardMeta';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import ExpandingSearch from '@modules/app/components/ExpandingSearch';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import ReservationTagChip from '@modules/reservations/components/ReservationTagChip';
import {detailCloseButtonSx} from '@modules/reservations/styles/reservationDetails.styles';
import {getGuestSearchMatches, getScheduleBookings, guestDisplayName} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleTime} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleTable} from '@modules/reservations/schedule/types';
import {reservationStatusStyle} from '@modules/reservations/types';
import type {GuestProfile, ScheduleReservation} from '@/types/firestore';

interface ScheduleReservationsDialogProps {
    dateLabel: string;
    /** Every reservation of the day. */
    reservations: ScheduleReservation[];
    guests: GuestProfile[];
    tables: ScheduleTable[];
    timeZone: string;
    /** Opens a reservation; without it the rows are only for reading. */
    onSelect?: (id: string) => void;
    onClose: () => void;
}

interface ReservationRow {
    reservation: ScheduleReservation;
    guestName: string;
    time: string;
    /** Missing while the reservation has no table. */
    tableLabel?: string;
    status: string;
}

/** The path of a booking; event bookings start as Pending, restaurant bookings as Reserved. */
const STATUS_ORDER = ['Pending', 'Reserved', 'Waiting', 'Checked In', 'Completed'];

/** Room for the search and filters plus every row of the day, so filtering never resizes the dialog. */
function listHeight(rowCount: number) {
    // The message for an empty result needs the height of three rows.
    const rows = Math.max(rowCount, 3);

    return {xs: 124 + rows * 108, sm: 116 + rows * 84};
}

const statusLabel = ({status, bookingType}: ScheduleReservation) => reservationStatusStyle(status, bookingType).label;

/** The day's reservations in the order the guests arrive. */
function buildRows(reservations: ScheduleReservation[], guests: GuestProfile[], tables: ScheduleTable[], timeZone: string): ReservationRow[] {
    const arrivals = new Map(getScheduleBookings(reservations, guests, false, timeZone).map((booking) => [booking.id, booking.startsAt]));
    const names = new Map(guests.map((guest) => [guest.id, guestDisplayName(guest)]));
    const labels = new Map(tables.map((table) => [table.id, table.label]));
    // A booking without a usable time goes last.
    const arrival = (reservation: ScheduleReservation) => arrivals.get(reservation.id) ?? Number.MAX_SAFE_INTEGER;

    return [...reservations].sort((a, b) => arrival(a) - arrival(b)).map((reservation) => {
        const startsAt = arrivals.get(reservation.id);

        return {
            reservation,
            guestName: names.get(reservation.guestId) ?? 'Guest',
            time: startsAt === undefined ? '—' : formatScheduleTime(startsAt, timeZone),
            tableLabel: reservation.tableId ? labels.get(reservation.tableId) ?? 'Other floor map' : undefined,
            status: statusLabel(reservation),
        };
    });
}

function ReservationListItem({row: {reservation, guestName, time, tableLabel}, onClick}: {row: ReservationRow; onClick?: () => void}) {
    const {guestsCount, status, bookingType, tag} = reservation;
    const {dot: color} = reservationStatusStyle(status, bookingType);
    const guestsText = `${guestsCount} ${guestsCount === 1 ? 'guest' : 'guests'}`;

    return (
        <ButtonBase
            onClick={onClick}
            disabled={!onClick}
            aria-label={`${guestName}, ${guestsText}, ${time}`}
            sx={{
                width: '100%', gap: 1.5, py: 1.25, pl: 2, pr: 1.5, textAlign: 'left', borderRadius: '14px', border: 1, borderColor: 'borderPrimary',
                bgcolor: 'glassBackground', boxShadow: `inset 4px 0 0 ${color}`, transition: 'border-color 200ms ease, background-color 200ms ease',
                '&:hover, &:focus-visible': {borderColor: color, bgcolor: alpha(color, 0.1)},
            }}
        >
            <Typography sx={{width: 46, flexShrink: 0, fontWeight: 700}}>{time}</Typography>
            <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                <Typography noWrap sx={{fontWeight: 600}}>{guestName}</Typography>
                <Stack direction='row' useFlexGap sx={{flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5}}>
                    <CardMeta Icon={GroupRounded}>{guestsText}</CardMeta>
                    <CardMeta Icon={TableRestaurantOutlined}>
                        {tableLabel ?? <Box component='span' sx={{color: 'warning.main'}}>No table</Box>}
                    </CardMeta>
                    {tag && <ReservationTagChip tag={tag} />}
                </Stack>
            </Stack>
            <ReservationStatusPill status={status} bookingType={bookingType} />
        </ButtonBase>
    );
}

/** Every reservation of the day, with a search by guest name and a filter by status. */
function ScheduleReservationsDialog({dateLabel, reservations, guests, tables, timeZone, onSelect, onClose}: ScheduleReservationsDialogProps) {
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<string | null>(null);
    const rows = buildRows(reservations, guests, tables, timeZone);
    const statuses = STATUS_ORDER.filter((option) => rows.some((row) => row.status === option));
    // A refresh can move the last reservation out of the chosen status; then the whole list is shown again.
    const activeStatus = status && statuses.includes(status) ? status : null;
    const matches = getGuestSearchMatches(reservations, guests, search);
    const shown = rows.filter((row) => (!activeStatus || row.status === activeStatus) && (!search.trim() || matches.has(row.reservation.id)));
    const total = `${rows.length} ${rows.length === 1 ? 'reservation' : 'reservations'}`;

    return (
        <DetailsDialog
            open
            maxWidth={600}
            contentHeight={listHeight(rows.length)}
            title='Reservations'
            detail={dateLabel}
            closeLabel='Close reservations'
            onClose={onClose}
            actions={<Button onClick={onClose} variant='outlined' size='small' sx={{...detailCloseButtonSx, px: 3}}>Close</Button>}
        >
            {rows.length === 0 ? (
                <Box sx={{py: 4}}>
                    <EmptyListMessage
                        icon={<EventBusyRounded sx={{fontSize: 48, color: 'textMuted'}} />}
                        title='No reservations yet'
                        description='Reservations for this day will be listed here.'
                    />
                </Box>
            ) : (
                <>
                    {/* Stays in view while the list scrolls under it; the negative offsets cover the padding of the dialog. */}
                    <Stack spacing={1} sx={{
                        position: 'sticky', top: -10, zIndex: 1, px: 1.5, py: 1, bgcolor: 'backgroundSurface', borderBottom: 1, borderColor: 'glassBorder',
                        // The doubled selector outweighs the margins the dialog's own stack sets.
                        '&&': {mx: -1.5, mt: -1.25},
                    }}>
                        <Stack direction='row' spacing={1} sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                            <Typography role='status' noWrap variant='body2' sx={{minWidth: 0, color: 'text.secondary'}}>
                                {shown.length === rows.length ? total : `${shown.length} of ${rows.length}`}
                            </Typography>
                            <ExpandingSearch value={search} onChange={setSearch} label='Search guests' placeholder='Guest name...' />
                        </Stack>
                        {statuses.length > 1 && (
                            <Stack direction='row' role='group' aria-label='Filter by status' spacing={0.75} sx={{overflowX: 'auto', scrollbarWidth: 'none'}}>
                                {[null, ...statuses].map((option) => (
                                    <Button
                                        key={option ?? 'all'}
                                        aria-pressed={activeStatus === option}
                                        onClick={() => setStatus(option)}
                                        sx={{
                                            minHeight: {xs: 44, sm: 34}, minWidth: 0, flexShrink: 0, px: 1.5, borderRadius: '999px', border: 1, fontSize: 13, textTransform: 'none',
                                            ...(activeStatus === option
                                                ? {borderColor: 'primary.main', bgcolor: ({palette}) => alpha(palette.primary.main, 0.16), color: 'text.primary'}
                                                : {borderColor: 'glassBorder', bgcolor: 'glassBackground', color: 'text.secondary'}),
                                        }}
                                    >
                                        {`${option ?? 'All'} ${option ? rows.filter((row) => row.status === option).length : rows.length}`}
                                    </Button>
                                ))}
                            </Stack>
                        )}
                    </Stack>
                    {shown.map((row) => <ReservationListItem key={row.reservation.id} row={row} onClick={onSelect && (() => onSelect(row.reservation.id))} />)}
                    {shown.length === 0 && (
                        <Box sx={{py: 4}}>
                            <EmptyListMessage
                                icon={<SearchOffRounded sx={{fontSize: 48, color: 'textMuted'}} />}
                                title='No matching reservations'
                                description='Try another name or choose All.'
                            />
                        </Box>
                    )}
                </>
            )}
        </DetailsDialog>
    );
}

export default ScheduleReservationsDialog;
