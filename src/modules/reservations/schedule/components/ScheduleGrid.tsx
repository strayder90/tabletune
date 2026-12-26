import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {alpha, Box, Typography} from '@mui/material';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';

import type {ScheduleBooking, ScheduleMove, ScheduleTable} from '@modules/reservations/schedule/types';
import {formatScheduleTime, scheduleBlockPosition} from '@modules/reservations/schedule/utils/scheduleLayout';
import {useContainerSize} from '@modules/floorEditor/hooks/useContainerSize';
import {getTableStatusColors} from '@modules/floorEditor/utils/tableUtils';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';

const MINUTE_MS = 60_000;
const MIN_PIXELS_PER_MINUTE = 1.5;
const HEADER_HEIGHT = 64;
const TABLE_COLUMN_WIDTH = 128;
const TIME_COLUMN_WIDTH = 84;
/** Nearer than this, the current time would be drawn over the label of a slot. */
const LABEL_CLEARANCE_MINUTES = 16;
const tableLabelCollator = new Intl.Collator('en', {numeric: true, sensitivity: 'base'});

interface ScheduleGridProps {
    tables: ScheduleTable[];
    bookings: ScheduleBooking[];
    windowStart: number;
    windowEnd: number;
    timeZone: string;
    now: number;
    intervalMinutes: number;
    matchedIds?: ReadonlySet<string>;
    /** Opens a booking; without it the blocks can at most be moved. */
    onEdit?: (id: string) => void;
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

interface PanState {
    pointerId: number;
    x: number;
    y: number;
    scrollLeft: number;
    scrollTop: number;
}

function snapMinutes(minutes: number, interval: number): number {
    return Math.round(minutes / interval) * interval;
}

function ScheduleGrid({tables, bookings, windowStart, windowEnd, timeZone, now, intervalMinutes, matchedIds, onEdit, onMove}: ScheduleGridProps) {
    const scrollArea = useRef<HTMLDivElement>(null);
    const {ref: measure, height: visibleHeight} = useContainerSize();
    const setScrollArea = useCallback((element: HTMLDivElement | null) => {
        scrollArea.current = element;
        measure(element);
    }, [measure]);
    const positionedWindow = useRef<string | null>(null);
    const drag = useRef<DragState | null>(null);
    const resize = useRef<ResizeState | null>(null);
    const pan = useRef<PanState | null>(null);
    const bookingElements = useRef(new Map<string, HTMLElement>());
    const [preview, setPreview] = useState<{id: string; end: number} | null>(null);
    const [panning, setPanning] = useState(false);
    const sortedTables = useMemo(() => [...tables].sort((a, b) => {
        const left = a.label.trim();
        const right = b.label.trim();

        if (!left || !right) return Number(!left) - Number(!right);

        return tableLabelCollator.compare(left, right);
    }), [tables]);
    const duration = Math.max(0, (windowEnd - windowStart) / MINUTE_MS);
    // A short event or working day is stretched to the bottom of the grid; a long one keeps its size and scrolls.
    const pixelsPerMinute = duration > 0 ? Math.max(MIN_PIXELS_PER_MINUTE, (visibleHeight - HEADER_HEIGHT) / duration) : MIN_PIXELS_PER_MINUTE;
    const height = duration * pixelsPerMinute;
    const slots = Array.from({length: Math.ceil(duration / intervalMinutes)}, (_, index) => index * intervalMinutes);
    const currentPosition = scheduleBlockPosition(now, now + 1, windowStart, windowEnd);
    const columns = tables.length ? `${TIME_COLUMN_WIDTH}px repeat(${tables.length}, minmax(${TABLE_COLUMN_WIDTH}px, 1fr))` : `${TIME_COLUMN_WIDTH}px`;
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
            HEADER_HEIGHT + (now - windowStart) / MINUTE_MS * pixelsPerMinute - scrollArea.current.clientHeight / 3);
        positionedWindow.current = key;
    }, [now, windowStart, windowEnd, pixelsPerMinute]);

    function isCoveredByNow(minute: number): boolean {
        const minutesToLabel = currentPosition ? currentPosition.top - minute - 8 : Infinity;

        return Math.abs(minutesToLabel) < LABEL_CLEARANCE_MINUTES;
    }

    function handleDrop(event: React.DragEvent<HTMLDivElement>, tableId: string) {
        event.preventDefault();
        const state = drag.current;

        if (!state) return;
        const {booking} = state;

        // A booking of the other business keeps its own time, which can lie outside the hours shown here.
        if (booking.bookedFor) {
            drag.current = null;
            onMove({id: booking.id, tableId, startsAt: booking.startsAt, endsAt: booking.endsAt, arrivalOnly: true});

            return;
        }
        const minutes = (event.clientY - event.currentTarget.getBoundingClientRect().top) / pixelsPerMinute;
        const startsAt = windowStart + snapMinutes(minutes - state.offsetMinutes, intervalMinutes) * MINUTE_MS;
        const endsAt = startsAt + booking.endsAt - booking.startsAt;
        drag.current = null;

        if (startsAt < windowStart || endsAt > windowEnd) return;
        onMove({id: booking.id, tableId, startsAt, endsAt, ...(booking.arrivalOnly ? {arrivalOnly: true} : {})});
    }

    function startPan(event: React.PointerEvent<HTMLDivElement>) {
        const target = event.target;

        if (event.pointerType !== 'mouse' || event.button !== 0 || !(target instanceof Element) ||
            !target.closest('[data-schedule-pan-surface]') || target.closest('button, a, input, [role="button"], [draggable="true"]')) return;

        event.preventDefault();
        pan.current = {pointerId: event.pointerId, x: event.clientX, y: event.clientY,
            scrollLeft: event.currentTarget.scrollLeft, scrollTop: event.currentTarget.scrollTop};
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setPanning(true);
    }

    function movePan(event: React.PointerEvent<HTMLDivElement>) {
        const state = pan.current;

        if (!state || state.pointerId !== event.pointerId) return;

        event.currentTarget.scrollLeft = state.scrollLeft - (event.clientX - state.x);
        event.currentTarget.scrollTop = state.scrollTop - (event.clientY - state.y);
    }

    function stopPan(event: React.PointerEvent<HTMLDivElement>) {
        if (pan.current?.pointerId !== event.pointerId) return;

        pan.current = null;
        setPanning(false);

        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    }

    return (
        <Box ref={setScrollArea} role='region' aria-label='Reservation schedule grid' tabIndex={0}
            onPointerDown={startPan} onPointerMove={movePan} onPointerUp={stopPan}
            onPointerCancel={stopPan} onLostPointerCapture={stopPan}
            sx={{overflow: 'auto', flex: 1, minWidth: 0, border: '1px solid', borderColor: (theme) => alpha(theme.palette.primary.main, 0.35), borderRadius: '16px',
                scrollbarWidth: 'none', '&::-webkit-scrollbar': {display: 'none'},
                '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.main', outlineOffset: '-2px'},
                ...(panning && {cursor: 'grabbing', userSelect: 'none', '& *': {cursor: 'grabbing !important'}})}}>
            <Box sx={{display: 'grid', gridTemplateColumns: columns, gridTemplateRows: `${HEADER_HEIGHT}px ${height}px`, minWidth: TIME_COLUMN_WIDTH + tables.length * TABLE_COLUMN_WIDTH, position: 'relative'}}>
                <Box sx={{position: 'sticky', top: 0, left: 0, zIndex: 6, bgcolor: 'backgroundSurfaceLight', display: 'grid', placeItems: 'center', borderBottom: '1px solid', borderRight: '1px solid', borderColor: 'glassBorder'}}>
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.75, color: 'text.secondary'}}>
                        <AccessTimeOutlined sx={{fontSize: 18}} />
                        <Typography variant='body2' sx={{fontWeight: 600}}>Time</Typography>
                    </Box>
                </Box>
                {sortedTables.map((table) => (
                    <Box key={table.id} sx={{position: 'sticky', top: 0, zIndex: 5, bgcolor: 'backgroundSurfaceLight', borderBottom: '1px solid', borderRight: '1px solid', borderColor: 'glassBorder', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.25}}>
                        <TableRestaurantOutlined color='primary' sx={{fontSize: 22}} />
                        <Box>
                            <Typography variant='body2' sx={{fontWeight: 700, lineHeight: 1.3}}>{table.label}</Typography>
                            <Typography variant='caption' sx={{display: 'block', lineHeight: 1.3, color: 'textMuted'}}>{table.capacity} seats</Typography>
                        </Box>
                    </Box>
                ))}
                <Box data-schedule-pan-surface sx={{position: 'sticky', left: 0, zIndex: 2, height, cursor: 'grab', bgcolor: 'backgroundSurface', borderRight: '1px solid', borderColor: 'glassBorder'}}>
                    {slots.map((minute) => (
                        <Typography key={minute} variant='caption' color='text.secondary' sx={{
                            position: 'absolute', top: minute * pixelsPerMinute + 3, width: '100%', textAlign: 'center', fontSize: 13,
                            visibility: isCoveredByNow(minute) ? 'hidden' : 'visible',
                        }}>
                            {formatScheduleTime(windowStart + minute * MINUTE_MS, timeZone)}
                        </Typography>
                    ))}
                </Box>
                {sortedTables.map((table) => (
                    <Box
                        key={table.id}
                        role='group'
                        data-schedule-pan-surface
                        aria-label={`${table.label} schedule`}
                        onDragOver={(event) => { if (drag.current) event.preventDefault(); }}
                        onDrop={(event) => handleDrop(event, table.id)}
                        sx={(theme) => ({
                            position: 'relative', height, cursor: 'grab', borderRight: '1px solid', borderColor: 'glassBorder',
                            backgroundColor: 'backgroundApp',
                            backgroundImage: `repeating-linear-gradient(to bottom, ${theme.palette.glassBorder} 0, ${theme.palette.glassBorder} 1px, transparent 1px, transparent ${intervalMinutes * pixelsPerMinute}px)`,
                        })}
                    >
                        {bookings.filter((booking) => booking.tableId === table.id).map((booking) => {
                            const end = preview?.id === booking.id ? preview.end : booking.endsAt;
                            const position = scheduleBlockPosition(booking.startsAt, end, windowStart, windowEnd);

                            if (!position) return null;
                            const status = booking.status === 'checked_in' ? 'occupied' :
                                ACTIVE_RESERVATION_STATUSES.includes(booking.status) ? 'reserved' : 'free';
                            const color = getTableStatusColors(status).stroke;
                            const guestsLabel = `${booking.guestsCount} ${booking.guestsCount === 1 ? 'guest' : 'guests'}`;
                            const isLocked = Boolean(booking.bookedFor) && !booking.editable;
                            const opens = onEdit && !isLocked;

                            return (
                                <Box
                                    key={booking.id}
                                    component={opens ? 'button' : 'div'}
                                    ref={(element: HTMLElement | null) => {
                                        if (element) bookingElements.current.set(booking.id, element);
                                        else bookingElements.current.delete(booking.id);
                                    }}
                                    {...(opens ? {type: 'button', onClick: () => onEdit(booking.id)} : {role: 'group'})}
                                    draggable={booking.editable}
                                    aria-label={[booking.guestName, guestsLabel, formatScheduleTime(booking.startsAt, timeZone), booking.bookedFor].filter(Boolean).join(', ')}
                                    onDragStart={(event: React.DragEvent<HTMLElement>) => {
                                        const offsetMinutes = (event.clientY - event.currentTarget.getBoundingClientRect().top) / pixelsPerMinute;
                                        drag.current = {booking, offsetMinutes};
                                        event.dataTransfer.effectAllowed = 'move';
                                        event.dataTransfer.setData('text/plain', booking.id);
                                    }}
                                    onDragEnd={() => { drag.current = null; }}
                                    sx={(theme) => ({
                                        position: 'absolute', top: position.top * pixelsPerMinute + 1,
                                        height: Math.max(1, position.height * pixelsPerMinute - 2),
                                        left: 4, right: 4, width: 'calc(100% - 8px)', overflow: 'hidden',
                                        // A button would centre its text in a tall block.
                                        display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch',
                                        textAlign: 'left', cursor: booking.editable ? 'grab' : opens ? 'pointer' : 'default',
                                        color: 'text.primary', borderRadius: '10px', py: 0.25, pr: 0.75, pl: 1.25,
                                        boxShadow: `inset 4px 0 0 ${color}`,
                                        border: matchedIds?.has(booking.id) ? `2px solid ${theme.palette.error.main}` : `1px solid ${alpha(color, 0.65)}`,
                                        backgroundColor: alpha(color, booking.status === 'checked_in' ? 0.32 : 0.19),
                                        '&:hover': {backgroundColor: alpha(color, 0.32)},
                                        '&:focus-visible': {outline: '2px solid', outlineColor: 'primary.light'},
                                        ...(isLocked && {borderStyle: 'dashed', opacity: 0.7, '&:hover': {}}),
                                    })}
                                >
                                    <Box component='span' sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                        <PersonOutlined sx={{fontSize: 16, flexShrink: 0}} />
                                        <Typography component='span' variant='body2' sx={{fontWeight: 700, lineHeight: 1.3}} noWrap>{booking.guestName}</Typography>
                                    </Box>
                                    <Box component='span' sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                        <GroupsOutlined sx={{fontSize: 16, flexShrink: 0}} />
                                        <Typography variant='caption' sx={{lineHeight: 1.3}} noWrap>{guestsLabel}</Typography>
                                    </Box>
                                    {booking.bookedFor && (
                                        <Box component='span' sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                                            <EventOutlined sx={{fontSize: 16, flexShrink: 0}} />
                                            <Typography variant='caption' sx={{lineHeight: 1.3}} noWrap>{booking.bookedFor}</Typography>
                                        </Box>
                                    )}
                                    {booking.editable && !booking.arrivalOnly && (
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
                                                const delta = snapMinutes((event.clientY - state.pointerY) / pixelsPerMinute, intervalMinutes);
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
                    <Box sx={{position: 'absolute', top: HEADER_HEIGHT + currentPosition.top * pixelsPerMinute, left: 0, right: 0, height: 2, bgcolor: 'secondary.main', pointerEvents: 'none', zIndex: 4}}>
                        <Box sx={{position: 'sticky', left: 0, width: TIME_COLUMN_WIDTH - 6, height: 26, bgcolor: 'secondary.main', borderRadius: '999px', transform: 'translateY(-12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5}}>
                            <AccessTimeOutlined sx={{fontSize: 15}} />
                            <Typography variant='caption' sx={{fontSize: 13, fontWeight: 700}}>{formatScheduleTime(now, timeZone)}</Typography>
                        </Box>
                    </Box>
                )}
            </Box>
        </Box>
    );
}

export default ScheduleGrid;
