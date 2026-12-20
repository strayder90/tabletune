import {describe, expect, it} from 'vitest';

import type {Venue} from '@/types/firestore';
import {addLocalDays, getServiceDayWindow, getServicePeriods, getVenueOperatingStatus, getVenueServiceDate, getVenueToday, instantToVenueParts, venueLocalToInstant} from '@/utils/venue-time';

const venue: Venue = {
    id: 'v', organizationId: 'o', name: 'Restaurant', type: 'restaurant', address: '', ownerId: 'u',
    active: true, timeZone: 'Europe/Paris', createdAt: '', updatedAt: '',
    serviceHours: {monday: [], tuesday: [], wednesday: [{opens: '18:00', closes: '02:00'}],
        thursday: [], friday: [], saturday: [], sunday: []},
};

describe('venue time', () => {
    it('converts wall times and calendar dates in the venue zone', () => {
        expect(venueLocalToInstant('2026-06-10', '18:00', 'Europe/Paris')).toBe('2026-06-10T16:00:00.000Z');
        expect(instantToVenueParts('2026-06-10T16:00:00Z', 'Europe/Paris')).toEqual({date: '2026-06-10', time: '18:00'});
        expect(getVenueToday('America/New_York', new Date('2026-06-10T01:00:00Z'))).toBe('2026-06-09');
        expect(addLocalDays('2024-02-28', 2)).toBe('2024-03-01');
        expect(() => addLocalDays('2026-02-30', 1)).toThrow();
        expect(() => venueLocalToInstant('2026-06-10', '25:00', 'UTC')).toThrow();
    });

    it('rejects nonexistent and ambiguous daylight-saving times by default', () => {
        expect(() => venueLocalToInstant('2026-03-29', '02:30', 'Europe/Paris')).toThrow();
        expect(() => venueLocalToInstant('2026-10-25', '02:30', 'Europe/Paris')).toThrow();
        expect(venueLocalToInstant('2026-10-25', '02:30', 'Europe/Paris', 'earlier')).toBe('2026-10-25T00:30:00.000Z');
        expect(venueLocalToInstant('2026-10-25', '02:30', 'Europe/Paris', 'later')).toBe('2026-10-25T01:30:00.000Z');
    });

    it('supports overnight hours, overrides and operating status', () => {
        expect(getVenueServiceDate(venue, new Date('2026-06-10T23:45:00Z'))).toBe('2026-06-10');
        expect(getVenueServiceDate(venue, new Date('2026-06-11T03:00:00Z'))).toBe('2026-06-11');
        expect(getServiceDayWindow(venue, '2026-06-10')).toEqual({
            start: '2026-06-10T16:00:00.000Z', end: '2026-06-11T00:00:00.000Z',
        });
        expect(getVenueOperatingStatus(venue, '2026-06-10T23:45:00Z')).toBe('closing_soon');
        expect(getVenueOperatingStatus(venue, '2026-06-10T20:00:00Z')).toBe('open');
        expect(getVenueOperatingStatus(venue, '2026-06-11T03:00:00Z')).toBe('closed');
        expect(getVenueOperatingStatus({...venue, timeZone: undefined}, new Date())).toBe('unknown');
        expect(getServicePeriods({...venue, serviceHours: {...venue.serviceHours!, dateOverrides: {'2026-06-10': []}}}, '2026-06-10')).toEqual([]);
        expect(getServicePeriods({...venue, serviceHours: {...venue.serviceHours!, closed: true}}, '2026-06-10')).toEqual([]);
    });
});
