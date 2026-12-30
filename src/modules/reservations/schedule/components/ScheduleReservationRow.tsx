import {memo} from 'react';
import {alpha, ButtonBase} from '@mui/material';
import GroupRounded from '@mui/icons-material/GroupRounded';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';

import CardMeta from '@modules/app/components/CardMeta';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import ReservationTagChip from '@modules/reservations/components/ReservationTagChip';
import type {ScheduleRow} from '@modules/reservations/schedule/utils/scheduleRows';
import {reservationStatusStyle} from '@modules/reservations/types';

interface ScheduleReservationRowProps {
    row: ScheduleRow;
    /** Opens the reservation; without it the row is only for reading. */
    onOpen?: (id: string) => void;
    /** Off in a list of reservations that all have no table. */
    showTable?: boolean;
}

/** One reservation in a list of the day. */
function ScheduleReservationRow({row: {reservation, guestName, time, tableLabel}, onOpen, showTable = true}: ScheduleReservationRowProps) {
    const {id, guestsCount, status, bookingType, tag} = reservation;
    const {dot: color} = reservationStatusStyle(status, bookingType);
    const noun = guestsCount === 1 ? 'guest' : 'guests';

    return (
        <ButtonBase
            onClick={onOpen && (() => onOpen(id))}
            disabled={!onOpen}
            aria-label={`${guestName}, ${guestsCount} ${noun}, ${time}`}
            sx={{
                width: '100%', gap: 1.5, py: 1.25, pl: 2, pr: 1.5, textAlign: 'left', borderRadius: '14px', border: 1, borderColor: 'borderPrimary',
                bgcolor: 'glassBackground', boxShadow: `inset 4px 0 0 ${color}`, transition: 'border-color 200ms ease, background-color 200ms ease',
                // Skip layout and paint far off screen. Remember the actual height of wrapped rows once seen.
                contentVisibility: 'auto', containIntrinsicBlockSize: 'auto 48px',
                '&:hover, &:focus-visible': {borderColor: color, bgcolor: alpha(color, 0.1)},
                '& .time': {typography: 'body1', width: 46, flexShrink: 0, fontWeight: 700},
                '& .guest': {display: 'flex', flexDirection: 'column', gap: 0.5, flex: 1, minWidth: 0},
                '& .name': {typography: 'body1', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'},
                '& .details': {display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5},
                '& .missing-table': {color: 'warning.main'},
                '@media (max-width: 345px)': {'& .noun': {display: 'none'}},
            }}
        >
            <span className='time'>{time}</span>
            <span className='guest'>
                <span className='name'>{guestName}</span>
                <span className='details'>
                    <CardMeta Icon={GroupRounded}>
                        {/* The smallest phones have no room for the word; without it guests and table stay on one line. */}
                        {guestsCount}<span className='noun'> {noun}</span>
                    </CardMeta>
                    {showTable && <CardMeta Icon={TableRestaurantOutlined}>
                        {tableLabel ?? <span className='missing-table'>No table</span>}
                    </CardMeta>}
                    {tag && <ReservationTagChip tag={tag} />}
                </span>
            </span>
            <ReservationStatusPill status={status} bookingType={bookingType} />
        </ButtonBase>
    );
}

// A day has hundreds of rows, and a live change concerns one of them.
export default memo(ScheduleReservationRow);
