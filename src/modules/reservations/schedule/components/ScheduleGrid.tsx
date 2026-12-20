import {useEffect, useRef, useState} from 'react';
import {alpha, Box, Typography} from '@mui/material';
import {AccessTimeOutlined, GroupsOutlined, PersonOutlined, TableRestaurantOutlined} from '@mui/icons-material';

import type {ScheduleBooking, ScheduleMove, ScheduleTable} from '@modules/reservations/schedule/types';
import {formatScheduleTime, scheduleBlockPosition} from '@modules/reservations/schedule/utils/scheduleLayout';
import {getTableStatusColors} from '@modules/floorEditor/utils/tableUtils';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';

const MINUTE_MS = 60_000;
const PIXELS_PER_MINUTE = 1.5;
const HEADER_HEIGHT = 64;
const TABLE_COLUMN_WIDTH = 128;

interface ScheduleGridProps {
    tables: ScheduleTable[];
    bookings: ScheduleBooking[];
    windowStart: number;
    windowEnd: number;
    timeZone: string;
    now: number;
    intervalMinutes: number;
    matchedIds?: ReadonlySet<string>;
    onEdit: (id: string) => void;
    onMove: (move: ScheduleMove) => void;
}

interface DragState {
    booking: ScheduleBooking;
    offsetMinutes: number;
}

interface ResizeState {
    booking: ScheduleBooking;
    pointerY: number;
    end: number;
}

function snapMinutes(minutes: number, interval: number): number {
    return Math.round(minutes / interval) * interval;
}

function ScheduleGrid({tables, bookings, windowStart, windowEnd, timeZone, now, intervalMinutes, matchedIds, onEdit, onMove}: ScheduleGridProps) {
    const scrollArea = useRef<HTMLDivElement>(null);
    const positionedWindow = useRef<string | null>(null);
    const drag = useRef<DragState | null>(null);
    const resize = useRef<ResizeState | null>(null);
    const bookingElements = useRef(new Map<string, HTMLButtonElement>());
    const [preview, setPreview] = useState<{id: string; end: number} | null>(null);
    const duration = Math.max(0, (windowEnd - windowStart) / MINUTE_MS);
    const height = duration * PIXELS_PER_MINUTE;
    const slots = Array.from({length: Math.ceil(duration / intervalMinutes)}, (_, index) => index * intervalMinutes);
    const currentPosition = scheduleBlockPosition(now, now + 1, windowStart, windowEnd);
    const columns = tables.length ? `76px repeat(${tables.length}, minmax(${TABLE_COLUMN_WIDTH}px, 1fr))` : '76px';
    const firstMatch = bookings.filter((booking) => matchedIds?.has(booking.id) && tables.some((table) => table.id === booking.tableId) &&
        scheduleBlockPosition(booking.startsAt, booking.endsAt, windowStart, windowEnd))
        .sort((a, b) => a.startsAt - b.startsAt)[0]?.id;

    useEffect(() => {
        if (firstMatch) bookingElements.current.get(firstMatch)?.scrollIntoView?.({block: 'nearest', inline: 'nearest', behavior: 'smooth'});
    }, [firstMatch]);

    useEffect(() => {
        const key = `${windowStart}:${windowEnd}`;

        if (!Number.isFinite(now) || now < windowStart || now >= windowEnd) {
            positionedWindow.current = null;

            return;
        }

        if (positionedWindow.current === key || !scrollArea.current) return;
        scrollArea.current.scrollTop = Math.max(0,
            HEADER_HEIGHT + (now - windowStart) / MINUTE_MS * PIXELS_PER_MINUTE - scrollArea.current.clientHeight / 3);
        positionedWindow.current = key;
    }, [now, windowStart, windowEnd]);

    function handleDrop(event: React.DragEvent<HTMLDivElement>, tableId: string) {
        event.preventDefault();
        const state = drag.current;

        if (!state) return;
        const minutes = (event.clientY - event.currentTarget.getBoundingClientRect().top) / PIXELS_PER_MINUTE;
        const startsAt = windowStart + snapMinutes(minutes - state.offsetMinutes, intervalMinutes) * MINUTE_MS;
        const endsAt = startsAt + state.booking.endsAt - state.booking.startsAt;
        drag.current = null;

        if (startsAt < windowStart || endsAt > windowEnd) return;
        onMove({id: state.booking.id, tableId, startsAt, endsAt});
    }

    return (
        <Box ref={scrollArea} sx={{overflow: 'auto', flex: 1, minWidth: 0, border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2}}>
            <Box sx={{display: 'grid', gridTemplateColumns: columns, gridTemplateRows: `${HEADER_HEIGHT}px ${height}px`, minWidth: 76 + tables.length * TABLE_COLUMN_WIDTH, position: 'relative'}}>
                <Box sx={{position: 'sticky', top: 0, left: 0, zIndex: 6, bgcolor: 'backgroundSurfaceLight', display: 'grid', placeItems: 'center', borderBottom: '1px solid', borderRight: '1px solid', borderColor: 'borderPrimary'}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                        <AccessTimeOutlined fontSize='small' color='disabled' />
                        <Typography variant='caption' color='text.secondary'>Time</Typography>
                    </Box>
                </Box>
                {tables.map((table) => (
                    <Box key={table.id} sx={{position: 'sticky', top: 0, zIndex: 5, bgcolor: 'backgroundSurfaceLight', borderBottom: '1px solid', borderRight: '1px solid', borderColor: 'borderPrimary', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1}}>
                        <TableRestaurantOutlined color='primary' fontSize='small' />
                        <Box>
                            <Typography sx={{fontWeight: 700}} variant='body2'>{table.label}</Typography>
                            <Typography variant='caption' color='text.secondary'>{table.capacity} seats</Typography>
                        </Box>
                    </Box>
                ))}
                <Box sx={{position: 'sticky', left: 0, zIndex: 2, height, bgcolor: 'backgroundSurface', borderRight: '1px solid', borderColor: 'borderPrimary'}}>
                    {slots.map((minute) => (
                        <Typography key={minute} variant='caption' color='text.secondary' sx={{position: 'absolute', top: minute * PIXELS_PER_MINUTE + 3, width: '100%', textAlign: 'center'}}>
                            {formatScheduleTime(windowStart + minute * MINUTE_MS, timeZone)}
                        </Typography>
                    ))}
                </Box>
                {tables.map((table) => (
                    <Box
                        key={table.id}
                        role='group'
                        aria-label={`${table.label} schedule`}
                        onDragOver={(event) => { if (drag.current) event.preventDefault(); }}
                        onDrop={(event) => handleDrop(event, table.id)}
                        sx={(theme) => ({
                            position: 'relative', height, borderRight: '1px solid', borderColor: 'borderPrimary',
                            backgroundColor: 'backgroundApp',
                            backgroundImage: `repeating-linear-gradient(to bottom, ${theme.palette.borderPrimary} 0, ${theme.palette.borderPrimary} 1px, transparent 1px, transparent ${intervalMinutes * PIXELS_PER_MINUTE}px)`,
                        })}
                    >
                        {bookings.filter((booking) => booking.tableId === table.id).map((booking) => {
                            const end = preview?.id === booking.id ? preview.end : booking.endsAt;
                            const position = scheduleBlockPosition(booking.startsAt, end, windowStart, windowEnd);

                            if (!position) return null;
                            const status = booking.status === 'checked_in' ? 'occupied' :
                                ACTIVE_RESERVATION_STATUSES.includes(booking.status) ? 'reserved' : 'free';
                            const color = getTableStatusColors(status).stroke;

                            return (
                                <Box
                                    key={booking.id}
                                    component='button'
                                    ref={(element: HTMLButtonElement | null) => {
                                        if (element) bookingElements.current.set(booking.id, element);
                                        else bookingElements.current.delete(booking.id);
                                    }}
                                    type='button'
                                    draggable={booking.editable}
                                    aria-label={`${booking.guestName}, ${booking.guestsCount} guests, ${formatScheduleTime(booking.startsAt, timeZone)}`}
                                    onClick={() => onEdit(booking.id)}
                                    onDragStart={(event) => {
                                        const offsetMinutes = (event.clientY - event.currentTarget.getBoundingClientRect().top) / PIXELS_PER_MINUTE;
                                        drag.current = {booking, offsetMinutes};
                                        event.dataTransfer.effectAllowed = 'move';
                                        event.dataTransfer.setData('text/plain', booking.id);
                                    }}
                                    onDragEnd={() => { drag.current = null; }}
                                    sx={(theme) => ({
                                        position: 'absolute', top: position.top * PIXELS_PER_MINUTE + 1,
                                        height: Math.max(1, position.height * PIXELS_PER_MINUTE - 2),
                                        left: 4, right: 4, width: 'calc(100% - 8px)', overflow: 'hidden',
                                        textAlign: 'left', cursor: booking.editable ? 'grab' : 'pointer',
                                        color: 'text.primary', borderRadius: 1.5, p: 0.75,
                                        border: matchedIds?.has(booking.id) ? `2px solid ${theme.palette.error.main}` : `1px solid ${alpha(color, 0.65)}`,
                                        backgroundColor: alpha(color, booking.status === 'checked_in' ? 0.32 : 0.19),
                                        '&:hover': {backgroundColor: alpha(color, 0.32)},
                                        '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.light'},
                                    })}
                                >
                                    <Box component='span' sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                        <GroupsOutlined sx={{fontSize: 16, flexShrink: 0}} />
                                        <Typography component='span' variant='body2' sx={{fontWeight: 700}} noWrap>{booking.guestName}</Typography>
                                    </Box>
                                    <Box component='span' sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                        <PersonOutlined sx={{fontSize: 15}} />
                                        <Typography variant='caption'>{booking.guestsCount} guests</Typography>
                                    </Box>
                                    {booking.editable && (
                                        <Box
                                            component='span'
                                            aria-hidden
                                            onClick={(event) => event.stopPropagation()}
                                            onPointerDown={(event) => {
                                                event.stopPropagation();
                                                event.preventDefault();
                                                event.currentTarget.setPointerCapture(event.pointerId);
                                                resize.current = {booking, pointerY: event.clientY, end: booking.endsAt};
                                            }}
                                            onPointerMove={(event) => {
                                                const state = resize.current;

                                                if (!state) return;
                                                const delta = snapMinutes((event.clientY - state.pointerY) / PIXELS_PER_MINUTE, intervalMinutes);
                                                state.end = Math.min(windowEnd, Math.max(state.booking.startsAt + intervalMinutes * MINUTE_MS, state.booking.endsAt + delta * MINUTE_MS));
                                                setPreview({id: state.booking.id, end: state.end});
                                            }}
                                            onPointerUp={() => {
                                                const state = resize.current;
                                                resize.current = null;
                                                setPreview(null);

                                                if (state && state.end !== state.booking.endsAt) {
                                                    onMove({id: state.booking.id, tableId: table.id, startsAt: state.booking.startsAt, endsAt: state.end});
                                                }
                                            }}
                                            onPointerCancel={() => { resize.current = null; setPreview(null); }}
                                            sx={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 7, cursor: 'ns-resize', touchAction: 'none'}}
                                        />
                                    )}
                                </Box>
                            );
                        })}
                    </Box>
                ))}
                {currentPosition && (
                    <Box sx={{position: 'absolute', top: HEADER_HEIGHT + currentPosition.top * PIXELS_PER_MINUTE, left: 0, right: 0, height: 2, bgcolor: 'secondary.main', pointerEvents: 'none', zIndex: 4}}>
                        <Box sx={{position: 'sticky', left: 0, width: 76, bgcolor: 'secondary.main', borderRadius: 1, transform: 'translateY(-45%)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.25}}>
                            <AccessTimeOutlined sx={{fontSize: 13}} />
                            <Typography variant='caption' sx={{fontWeight: 700}}>{formatScheduleTime(now, timeZone)}</Typography>
                        </Box>
                    </Box>
                )}
            </Box>
        </Box>
    );
}

export default ScheduleGrid;
