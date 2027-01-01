import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useAnalyticsFilters} from '@modules/analytics/hooks/useAnalyticsFilters';

const VENUES = [{id: 'paris', timeZone: 'Europe/Paris'}, {id: 'tokyo', timeZone: 'Asia/Tokyo'}];

type TenantProps = {venueId?: string; organizationId?: string};

function renderTenantFilters(initialProps: TenantProps) {
    return renderHook(
        ({venueId, organizationId}: TenantProps) => useAnalyticsFilters(venueId, organizationId),
        {initialProps}
    );
}

describe('useAnalyticsFilters', () => {
    beforeEach(() => {
        vi.stubEnv('TZ', 'UTC');
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    test('given default filters, when the hook mounts, then This week is selected and custom dates stay available', () => {
        // GIVEN a first render with no user input
        // WHEN the filter hook mounts
        const {result} = renderHook(() => useAnalyticsFilters());

        // THEN default is This week (no custom range visible) with stable custom-date defaults for later switching
        expect(result.current.filters.venueId).toBe('');
        expect(result.current.filters.preset).toBe('thisWeek');
        expect(result.current.filters.eventId).toBe('all');
        expect(result.current.filters.customStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.current.filters.customEnd).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.current.range).not.toBeNull();
        expect(result.current.rangeError).toBeNull();
    });

    test('the report starts and ends with the days of the chosen venue, not of the device', () => {
        vi.useFakeTimers({now: new Date('2026-11-30T22:00:00Z')});

        try {
            const {result} = renderHook(() => useAnalyticsFilters('paris', 'org-1', VENUES));
            act(() => result.current.setPreset('thisMonth'));
            expect(result.current.range).toMatchObject({start: '2026-11-01', end: '2026-11-30', timeZone: 'Europe/Paris'});

            act(() => result.current.setVenue('tokyo'));
            expect(result.current.range).toMatchObject({start: '2026-12-01', end: '2026-12-01', timeZone: 'Asia/Tokyo'});
        } finally {
            vi.useRealTimers();
        }
    });

    test('given an incomplete custom range, when dates are cleared, then the range is suppressed with an inline error', () => {
        // GIVEN a custom range selected by the user
        const {result} = renderHook(() => useAnalyticsFilters());

        // WHEN dates are cleared
        act(() => {
            result.current.setPreset('custom');
            result.current.setCustomStart('');
            result.current.setCustomEnd('');
        });

        // THEN no range is produced and the page can show an inline validation message
        expect(result.current.range).toBeNull();
        expect(result.current.rangeError).toBe('Enter a valid start and end date, in this order and at most ten years apart.');
    });

    test('given a valid custom range, when both dates are entered, then the range resolves and the error clears', () => {
        // GIVEN custom mode with an incomplete range
        const {result} = renderHook(() => useAnalyticsFilters());
        act(() => {
            result.current.setPreset('custom');
        });

        // WHEN both valid dates are entered in order
        act(() => {
            result.current.setCustomStart('2026-11-10');
            result.current.setCustomEnd('2026-11-12');
        });

        // THEN the inclusive range resolves and validation passes
        expect(result.current.range).toEqual({start: '2026-11-10', end: '2026-11-12', dayCount: 3});
        expect(result.current.rangeError).toBeNull();
    });

    test('given an event selection, when the handler runs, then only the event filter changes', () => {
        // GIVEN the default filters
        const {result} = renderHook(() => useAnalyticsFilters());

        // WHEN an event is selected
        act(() => {
            result.current.setEvent('event-2');
        });

        // THEN the rest of the filter state is preserved
        expect(result.current.filters.eventId).toBe('event-2');
        expect(result.current.filters.preset).toBe('thisWeek');
    });

    test('given a venue switch, when the organization stays the same, then every filter resets to default This week', () => {
        // GIVEN a tenant with an event and a custom range selected
        const {result, rerender} = renderTenantFilters({venueId: 'venue-1', organizationId: 'org-1'});
        act(() => {
            result.current.setEvent('event-2');
            result.current.setPreset('custom');
            result.current.setCustomStart('2026-11-10');
            result.current.setCustomEnd('2026-11-12');
        });
        expect(result.current.filters.venueId).toBe('venue-1');
        expect(result.current.filters.eventId).toBe('event-2');

        // WHEN the active venue changes within the same organization
        rerender({venueId: 'venue-2', organizationId: 'org-1'});

        // THEN filters reset to defaults for the new venue (This week) with custom-date defaults preserved
        expect(result.current.filters.venueId).toBe('venue-2');
        expect(result.current.filters.preset).toBe('thisWeek');
        expect(result.current.filters.eventId).toBe('all');
        expect(result.current.filters.customStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.current.filters.customEnd).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.current.rangeError).toBeNull();
    });

    test('given an organization switch, when the tenant changes, then every filter resets again', () => {
        // GIVEN two successive tenants
        const {result, rerender} = renderTenantFilters({venueId: 'venue-1', organizationId: 'org-1'});
        rerender({venueId: 'venue-2', organizationId: 'org-2'});
        act(() => {
            result.current.setEvent('event-9');
        });
        expect(result.current.filters.eventId).toBe('event-9');

        // WHEN the organization changes again
        rerender({venueId: 'venue-3', organizationId: 'org-3'});

        // THEN the selection is cleared and the new active venue becomes the scope (defaults reset)
        expect(result.current.filters.venueId).toBe('venue-3');
        expect(result.current.filters.preset).toBe('thisWeek');
        expect(result.current.filters.eventId).toBe('all');
        expect(result.current.filters.customStart).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(result.current.filters.customEnd).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    test('given an unresolved tenant, when it first resolves, then existing filter input is preserved', () => {
        // GIVEN no tenant yet and a filter chosen before resolution
        const {result, rerender} = renderTenantFilters({venueId: undefined, organizationId: undefined});
        act(() => {
            result.current.setEvent('event-2');
        });

        // WHEN the initial venue resolves (and rerenders unchanged)
        rerender({venueId: 'venue-1', organizationId: 'org-1'});
        rerender({venueId: 'venue-1', organizationId: 'org-1'});

        // THEN it is not mistaken for a tenant switch
        expect(result.current.filters.eventId).toBe('event-2');
        expect(result.current.filters.venueId).toBe('venue-1');
    });

    test('given a resolved active venue, when the hook mounts, then that venue is the default scope', () => {
        // GIVEN the tenant resolved before the hook mounts
        // WHEN the filter hook initializes
        const {result} = renderTenantFilters({venueId: 'venue-7', organizationId: 'org-1'});

        // THEN the page-local venue filter starts on the active venue
        expect(result.current.filters.venueId).toBe('venue-7');
    });

    test('given custom filters, when a venue is selected, then only the venue and event fields change', () => {
        // GIVEN a custom range with a specific event on the active venue
        const {result} = renderTenantFilters({venueId: 'venue-1', organizationId: 'org-1'});
        act(() => {
            result.current.setPreset('custom');
            result.current.setCustomStart('2026-11-10');
            result.current.setCustomEnd('2026-11-12');
            result.current.setEvent('event-2');
        });

        // WHEN a different venue is chosen locally
        act(() => {
            result.current.setVenue('venue-2');
        });

        // THEN the scope changes and the stale event is cleared, while the range survives
        expect(result.current.filters).toEqual({
            venueId: 'venue-2',
            preset: 'custom',
            eventId: 'all',
            customStart: '2026-11-10',
            customEnd: '2026-11-12',
        });
        expect(result.current.range).toEqual({start: '2026-11-10', end: '2026-11-12', dayCount: 3});
    });

    test('the choices stay when the venue is unknown for a moment and comes back', () => {
        const {result, rerender} = renderTenantFilters({venueId: 'venue-1', organizationId: 'org-1'});

        act(() => result.current.setPreset('thisMonth'));
        rerender({});
        rerender({venueId: 'venue-1', organizationId: 'org-1'});
        expect(result.current.filters).toMatchObject({preset: 'thisMonth', venueId: 'venue-1'});
    });
});
