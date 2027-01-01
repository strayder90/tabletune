import {afterEach, describe, expect, test, vi} from 'vitest';

import {
    filterVenueTimeZones, getDefaultVenueTimeZone, getVenueTimeZoneOptions, isSelectableVenueTimeZone, venueTimeZoneSearchText,
} from '@/utils/venue-timezones';
import * as venueTime from '@/utils/venue-time';

describe('venue timezone options', () => {
    afterEach(() => vi.restoreAllMocks());

    test('includes European and US zones and preserves a valid existing alias', () => {
        const zones = getVenueTimeZoneOptions('US/Eastern');

        expect(zones).toEqual(expect.arrayContaining([
            'Europe/Belgrade', 'Europe/Athens', 'America/New_York', 'America/Chicago',
            'America/Denver', 'America/Los_Angeles', 'America/Phoenix', 'UTC', 'US/Eastern',
        ]));
        expect(getVenueTimeZoneOptions('Invalid/Zone')).not.toContain('Invalid/Zone');
    });

    test('provides valid fallback zones when supportedValuesOf is unavailable', () => {
        vi.spyOn(Intl, 'supportedValuesOf').mockImplementation(() => { throw new Error('Unsupported'); });
        const zones = getVenueTimeZoneOptions();

        expect(zones).toEqual(expect.arrayContaining(['Europe/Belgrade', 'Europe/Athens', 'America/Phoenix']));
        expect(() => zones.forEach((timeZone) => new Intl.DateTimeFormat('en', {timeZone}).format())).not.toThrow();
    });

    test('supports searching by city and country', () => {
        expect(venueTimeZoneSearchText('Europe/Belgrade')).toContain('Serbia');
        expect(venueTimeZoneSearchText('Europe/Athens')).toContain('Greece');
        expect(venueTimeZoneSearchText('America/New_York')).toContain('New York');
        expect(venueTimeZoneSearchText('America/Phoenix')).toContain('United States');
    });

    test('matches complete country searches without unrelated city substrings', () => {
        const zones = ['America/New_York', 'America/Phoenix', 'America/Indiana/Knox',
            'Africa/Lusaka', 'Asia/Jerusalem', 'Europe/Belgrade', 'Europe/Athens'];

        for (const query of ['USA', 'US', 'United States']) {
            expect(filterVenueTimeZones(zones, query)).toEqual(zones.slice(0, 3));
        }

        expect(filterVenueTimeZones(zones, 'Serbia')).toEqual(['Europe/Belgrade']);
        expect(filterVenueTimeZones(zones, 'Greece')).toEqual(['Europe/Athens']);
        expect(filterVenueTimeZones(zones, 'New York')).toEqual(['America/New_York']);
        expect(filterVenueTimeZones(zones, 'Jerusalem')).toEqual([]);
    });

    test('excludes listed regions and their aliases from choices while retaining the current value for display', () => {
        const excluded = ['Asia/Tokyo', 'Indian/Chagos', 'Pacific/Honolulu', 'Atlantic/Azores',
            'Australia/Sydney', 'Africa/Cairo', 'Antarctica/McMurdo', 'Arctic/Longyearbyen', 'US/Hawaii'];

        for (const zone of excluded) {
            expect(isSelectableVenueTimeZone(zone)).toBe(false);
            expect(getVenueTimeZoneOptions(zone)).toContain(zone);
            expect(filterVenueTimeZones(getVenueTimeZoneOptions(zone), zone)).toEqual([]);
            expect(filterVenueTimeZones(getVenueTimeZoneOptions(), '')).not.toContain(zone);
        }

        expect(isSelectableVenueTimeZone('America/Los_Angeles')).toBe(true);
        expect(isSelectableVenueTimeZone('Europe/Athens')).toBe(true);
        expect(isSelectableVenueTimeZone('UTC')).toBe(true);
    });

    test('uses UTC for new venues when the device timezone is excluded', () => {
        vi.spyOn(venueTime, 'resolveVenueTimeZone').mockReturnValue({timeZone: 'Asia/Tokyo', isFallback: false});
        expect(getDefaultVenueTimeZone()).toBe('UTC');
        vi.mocked(venueTime.resolveVenueTimeZone).mockReturnValue({timeZone: 'Europe/Belgrade', isFallback: false});
        expect(getDefaultVenueTimeZone()).toBe('Europe/Belgrade');
    });

    test('a zone that does not exist cannot be chosen, however often it is asked', () => {
        expect(isSelectableVenueTimeZone('Europe/Atlantis')).toBe(false);
        expect(isSelectableVenueTimeZone('Europe/Atlantis')).toBe(false);
    });
});
