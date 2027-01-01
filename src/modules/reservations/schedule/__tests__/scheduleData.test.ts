import {describe, expect, test} from 'vitest';

import type {GuestProfile, Reservation, ServiceReservation, Venue} from '@/types/firestore';
import {getEventBlocks, getScheduleBookings, getScheduleMetrics, getScheduleWindow, guestDisplayName, isCancelled, isScheduleVisible, reservationDate} from '@modules/reservations/schedule/utils/scheduleData';
import {formatScheduleDate, formatScheduleTime, scheduleBlockPosition, schedulePeriodDates, shiftScheduleDate, shiftSchedulePeriod} from '@modules/reservations/schedule/utils/scheduleLayout';
import type {ScheduleBooking} from '@modules/reservations/schedule/types';

const booking: ServiceReservation = {
    id: 'b', organizationId: 'o', venueId: 'v', bookingType: 'service', guestId: 'g', tableId: 't',
    status: 'checked_in', guestsCount: 2, deposit: 0, depositCurrency: '', notes: '', tag: null,
    reservedBy: 'u', createdBy: 'u', createdAt: '', updatedAt: '', serviceDate: '2026-06-10',
    startsAt: '2026-06-10T09:00:00.000Z', endsAt: '2026-06-10T10:00:00.000Z',
};
const venue: Venue = {
    id: 'v', organizationId: 'o', name: 'Restaurant', type: 'restaurant', address: '', ownerId: 'u',
    active: true, timeZone: 'UTC', createdAt: '', updatedAt: '',
    serviceHours: {monday: [], tuesday: [], wednesday: [{opens: '12:00', closes: '22:00'}], thursday: [], friday: [], saturday: [], sunday: []},
};
const guest: GuestProfile = {id: 'g', organizationId: 'o', firstName: 'Ada', lastName: 'Lee', phoneNumber: null, email: '', notes: '', tags: [], createdAt: '', updatedAt: ''};
const tables = [{id: 't', label: 'Table 1', capacity: 4}, {id: 't2', label: 'Table 2', capacity: 4}];

describe('schedule calendar', () => {
    test('handles calendar boundaries and period navigation', () => {
        expect(shiftScheduleDate('2024-02-28', 1)).toBe('2024-02-29');
        expect(shiftSchedulePeriod('2024-01-31', 'month', 1)).toBe('2024-02-29');
        expect(shiftSchedulePeriod('2026-01-01', 'day', -1)).toBe('2025-12-31');
        expect(shiftSchedulePeriod('2026-06-10', 'week', 1)).toBe('2026-06-17');
        expect(schedulePeriodDates('2026-06-10', 'day')).toEqual(['2026-06-10']);
        expect(schedulePeriodDates('2026-06-10', 'week')).toEqual(['2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14']);
        expect(schedulePeriodDates('2026-06-10', 'month')).toHaveLength(42);
        expect(schedulePeriodDates('2026-06-10', 'month')[0]).toBe('2026-06-01');
    });

    test('clips blocks and formats venue time', () => {
        expect(scheduleBlockPosition(0, 120_000, 60_000, 180_000)).toEqual({top: 0, height: 1});
        expect(scheduleBlockPosition(0, 60_000, 60_000, 180_000)).toBeNull();
        expect(scheduleBlockPosition(0, 60_000, 60_000, 0)).toBeNull();
        expect(formatScheduleTime(Date.parse('2026-06-10T09:00:00Z'), 'Europe/Paris')).toBe('11:00');
        expect(formatScheduleDate('2026-06-10', {weekday: 'long'})).toBe('Wednesday');
    });
});

describe('schedule data', () => {
    test('renders arrival-only service and event bookings in venue time without changing their records', () => {
        const service = {...booking, endsAt: null, status: 'confirmed' as const};
        const event: Reservation = {
            id: 'event-booking', organizationId: 'o', venueId: 'v', eventId: 'event', guestId: 'g', tableId: 't2',
            status: 'confirmed', guestsCount: 3, date: '2026-06-10', time: '12:00', createdAt: '', updatedAt: '', createdBy: 'u',
            deposit: 0, depositCurrency: '', notes: '', tag: null, reservedBy: 'u',
        };
        const blocks = getScheduleBookings([service, event], [guest], true, 'Europe/Belgrade');

        expect(blocks).toHaveLength(2);
        expect(blocks[0]).toMatchObject({id: 'b', arrivalOnly: true, editable: true, startsAt: Date.parse(booking.startsAt)});
        expect(blocks[1]).toMatchObject({id: event.id, arrivalOnly: true, editable: true, startsAt: Date.parse('2026-06-10T10:00:00Z')});
        expect(service.endsAt).toBeNull();
        expect(event).not.toHaveProperty('endsAt');
        expect(getScheduleBookings([{...event, time: 'invalid'}], [], true, 'UTC')).toEqual([]);
    });
    test('expands service hours for bookings outside opening hours', () => {
        expect(getScheduleWindow(venue, booking.serviceDate, [booking], 'UTC')).toEqual({
            start: Date.parse(booking.startsAt), end: Date.parse('2026-06-10T22:00:00Z'),
        });
        expect(getScheduleWindow(venue, '2026-06-11', [], 'UTC')).toEqual({
            start: Date.parse('2026-06-11T00:00:00Z'), end: Date.parse('2026-06-12T00:00:00Z'),
        });
    });

    test('shows tables that are booked for an event after closing time', () => {
        const forTheEvent: ScheduleBooking = {id: 'party', guestName: 'Ada Lee', guestsCount: 2, tableId: 't', status: 'confirmed', editable: false,
            startsAt: Date.parse('2026-06-10T23:00:00Z'), endsAt: Date.parse('2026-06-11T06:00:00Z')};

        expect(getScheduleWindow(venue, booking.serviceDate, [], 'UTC', null, [forTheEvent])).toEqual({
            start: Date.parse('2026-06-10T12:00:00Z'), end: Date.parse('2026-06-11T00:00:00Z'),
        });
    });

    test('counts unique seated tables and excludes cancelled bookings', () => {
        const reservations = [booking, {...booking, id: 'b2'}, {...booking, id: 'b3', tableId: 't2', status: 'confirmed' as const},
            {...booking, id: 'b4', status: 'cancelled' as const}];
        expect(getScheduleMetrics(reservations, tables)).toEqual({reservations: 3, guests: 6, seatedTables: 1, totalTables: 2, occupancy: 50});
        expect(getScheduleMetrics([], []).occupancy).toBe(0);
        expect(getScheduleBookings(reservations, [guest], true)).toHaveLength(3);
        expect(getScheduleBookings([booking], [guest], true)[0]).toMatchObject({guestName: 'Ada Lee', editable: true});
        expect(getScheduleBookings([{...booking, status: 'completed', tableId: null}], [], true)).toEqual([]);
        expect(getScheduleBookings([{...booking, endsAt: 'invalid'}], [], true)).toEqual([]);
        expect(guestDisplayName(undefined)).toBe('Guest');
        expect(isCancelled({...booking, status: 'no_show'})).toBe(true);
        expect(reservationDate(booking)).toBe(booking.serviceDate);
    });

    test('hides released service bookings from the schedule and metrics while retaining event history behavior', () => {
        const released = {...booking, status: 'completed' as const, tableId: null};
        const other = {...booking, id: 'other', status: 'confirmed' as const};
        const event = {id: 'event-booking', organizationId: 'o', venueId: 'v', eventId: 'event', guestId: 'g', tableId: 't',
            status: 'completed' as const, guestsCount: 2, date: '2026-06-10', time: '12:00', createdAt: '', updatedAt: '', createdBy: 'u',
            deposit: 0, depositCurrency: '', notes: '', tag: null, reservedBy: 'u'};

        expect(isScheduleVisible(released)).toBe(false);
        expect(isScheduleVisible(event)).toBe(true);
        expect(getScheduleBookings([released, other], [guest], true).map((item) => item.id)).toEqual(['other']);
        expect(getScheduleMetrics([released, other], tables)).toEqual({reservations: 1, guests: 2, seatedTables: 0, totalTables: 2, occupancy: 0});
    });
});

describe('bookings with something missing', () => {
    test('a guest without a name, or whose profile is gone, is still listed', () => {
        expect(guestDisplayName({firstName: ' ', lastName: ''})).toBe('Guest');
        expect(getScheduleBookings([booking], [], true)[0]?.guestName).toBe('Guest');
    });

    test('a booking without a usable time neither shows in the plan nor stretches its hours', () => {
        const broken = {...booking, startsAt: 'not a time', endsAt: null};

        expect(getScheduleBookings([broken], [guest], true)).toEqual([]);
        expect(getScheduleWindow(venue, '2026-06-10', [broken], 'UTC')).toEqual(getScheduleWindow(venue, '2026-06-10', [], 'UTC'));
    });

    test('guests who stay longer than planned are drawn until now, without an end', () => {
        const now = Date.parse('2026-06-10T10:20:00Z');
        const [drawn] = getScheduleBookings([booking], [guest], true, 'UTC', {venue, now});

        expect(drawn).toMatchObject({endsAt: now, arrivalOnly: true});
    });

    test('guests of an event that is gone take no table in the day-to-day plan', () => {
        const ofEvent = {...booking, bookingType: undefined, eventId: 'gone', date: '2026-06-10', time: '20:00', status: 'confirmed'} as unknown as Reservation;

        expect(getEventBlocks([ofEvent], [], [guest], venue, Date.parse('2026-06-10T09:00:00Z'))).toEqual([]);
    });
});

test('a booking that ends before it begins does not stretch the day', () => {
    const broken = {...booking, startsAt: '2026-06-10T09:00:00.000Z', endsAt: '2026-06-10T08:00:00.000Z'};

    expect(getScheduleWindow(venue, '2026-06-10', [broken], 'UTC')).toEqual(getScheduleWindow(venue, '2026-06-10', [], 'UTC'));
});
