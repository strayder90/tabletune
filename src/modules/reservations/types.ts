import type {SxProps, Theme} from '@mui/material';

import type {Event, GuestProfile, ReservationStatus, ScheduleReservation} from '@/types/firestore';
import {instantToVenueParts} from '@/utils/venue-time';
import {formatDateMedium} from '@utils/date-utils';

export type {ReservationTab as TabType} from '@redux/reservations/ReservationsSlice';

export interface ReservationDisplayData {
    id: string;
    eventId: string;
    tableId?: string;
    time: string;
    guestName: string;
    guestPhone: string;
    guestEmail: string;
    guestTags: string[];
    tableLabel: string;
    tag: string | null;
    creatorName: string;
    partySize: number;
    status: ReservationStatus;
    notes: string;
    createdAt: string;
    guestsCount: number;
    date: string;
    reservationNumber: string;
    bookingType?: 'service' | 'event';
}

export interface StatsData {
    todayReservations: number;
    checkedIn: number;
    pending: number;
    waitList: number;
    history: number;
}

export interface EventSelectorProps {
    events: Event[];
    selectedEventId: string | null;
    onChange: (eventId: string) => void;
    disabled?: boolean;
    /** Renders a native OS picker for mobile touch surfaces instead of the MUI menu. */
    native?: boolean;
}

export interface ReservationSearchProps {
    value: string;
    onChange: (value: string) => void;
    sx?: SxProps<Theme>;
    fullWidth?: boolean;
    /** Renders one full-width field for the mobile filter sheet. */
    sheetMode?: boolean;
}

export const STATUS_STYLE: Record<string, {dot: string; label: string}> = {
    pending: {dot: '#F59E0B', label: 'Pending'},
    confirmed: {dot: '#F59E0B', label: 'Pending'},
    arrived: {dot: '#F59E0B', label: 'Pending'},
    checked_in: {dot: '#10B981', label: 'Checked'},
    waiting: {dot: '#8B5CF6', label: 'Waiting'},
    cancelled: {dot: '#9E9E9E', label: 'Cancelled'},
    completed: {dot: '#6B7280', label: 'Completed'},
    no_show: {dot: '#EF4444', label: 'No Show'},
};

const RESERVED_STYLE = {dot: '#3B82F6', label: 'Reserved'};

/** A restaurant booking that still holds its table and can be checked in. */
export function isServiceReserved(status: string, bookingType?: 'service' | 'event'): boolean {
    return bookingType === 'service' && ['confirmed', 'pending', 'arrived', 'waiting'].includes(status);
}

export function reservationStatusStyle(status: string, bookingType?: 'service' | 'event') {
    // The list counts every waiting booking under Waiting, so no other view may call it Reserved.
    if (status !== 'waiting' && isServiceReserved(status, bookingType)) return RESERVED_STYLE;

    return STATUS_STYLE[status] ?? STATUS_STYLE.pending;
}

export const TAG_COLORS: Record<string, string> = {
    VIP: '#F59E0B',
    Influencer: '#3B82F6',
    Regular: '#9E9E9E',
    'High Spender': '#FFD700',
    Birthday: '#EC4899',
    'Walk-in': '#F97316',
    'Special Request': '#14B8A6',
    'Bachelor Party': '#8B5CF6',
    Celebration: '#14B8A6',
    Blacklisted: '#EF4444',
};

export function buildReservationDisplayData(
    reservation: ScheduleReservation,
    guestLookup: Map<string, GuestProfile>,
    userLookup: Map<string, string>,
    tableLookup: Map<string, string> = new Map(),
    timeZone: string = 'UTC'
): ReservationDisplayData {
    const guest = guestLookup.get(reservation.guestId);
    const guestName = guest ? `${guest.firstName} ${guest.lastName}` : 'Unknown';
    const guestPhone = guest?.phoneNumber || '—';
    const guestEmail = guest?.email || '—';

    const guestTags: string[] = [...(guest?.tags || [])];

    const date = formatDateMedium(reservation.bookingType === 'service' ? reservation.serviceDate : reservation.date);

    const tableLabel = reservation.tableId
        ? tableLookup.get(reservation.tableId) ?? `Table ${reservation.tableId.slice(0, 8)}`
        : '—';

    const tag = reservation.tag || null;
    // Credit the person selected in Reserved by. Older bookings may only have
    // createdBy, which records the account that entered the booking.
    const creditedUserId = reservation.reservedBy || reservation.createdBy;
    const creatorName = creditedUserId ? (userLookup.get(creditedUserId) || '—') : '—';

    return {
        id: reservation.id,
        bookingType: reservation.bookingType === 'service' ? 'service' : 'event',
        eventId: reservation.eventId ?? '',
        tableId: reservation.tableId ?? undefined,
        time: reservation.bookingType === 'service'
            ? instantToVenueParts(reservation.startsAt, timeZone).time : reservation.time || '—',
        guestName,
        guestPhone,
        guestEmail,
        guestTags,
        tableLabel,
        tag,
        creatorName,
        partySize: reservation.guestsCount,
        status: reservation.status,
        notes: reservation.notes || '',
        createdAt: reservation.createdAt,
        guestsCount: reservation.guestsCount,
        date,
        reservationNumber: reservation.id.slice(0, 8),
    };
}

