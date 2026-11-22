import {act, renderHook} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {useAnalyticsFilters} from '@modules/analytics/hooks/useAnalyticsFilters';

type TenantProps = {venueId?: string; organizationId?: string};

const INITIAL_FILTERS = {
    venueId: '',
    preset: 'thisWeek' as const,
    eventId: 'all',
    customStart: '',
    customEnd: '',
};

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

    test('given default filters, when the hook mounts, then this week and all events are selected', () => {
        // GIVEN a first render with no user input
        // WHEN the filter hook mounts
        const {result} = renderHook(() => useAnalyticsFilters());

        // THEN a usable default range is resolved without a validation error
        expect(result.current.filters).toEqual({
            venueId: '',
            preset: 'thisWeek',
            eventId: 'all',
            customStart: '',
            customEnd: '',
        });
        expect(result.current.range).toEqual({
            start: '2026-11-16',
            end: expect.stringContaining('2026-11-2'),
            dayCount: expect.any(Number),
        });
        expect(result.current.rangeError).toBeNull();
    });

    test('given an incomplete custom range, when filters change, then the range is suppressed with an inline error', () => {
        // GIVEN the default filters
        const {result} = renderHook(() => useAnalyticsFilters());

        // WHEN custom is selected with no dates
        act(() => {
            result.current.setPreset('custom');
        });

        // THEN no range is produced and the page can show an inline validation message
        expect(result.current.range).toBeNull();
        expect(result.current.rangeError).toBe('Enter a valid start date, end date, and ordering.');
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

    test('given a venue switch, when the organization stays the same, then every filter resets', () => {
        // GIVEN a tenant with an event and a custom range selected
        const {result, rerender} = renderTenantFilters({venueId: 'venue-1', organizationId: 'org-1'});
        act(() => {
            result.current.setEvent('event-2');
            result.current.setPreset('custom');
        });
        act(() => {
            result.current.setCustomStart('2026-11-10');
            result.current.setCustomEnd('2026-11-12');
        });
        expect(result.current.filters).toEqual({
            venueId: 'venue-1', preset: 'custom', eventId: 'event-2', customStart: '2026-11-10', customEnd: '2026-11-12',
        });

        // WHEN the active venue changes within the same organization
        rerender({venueId: 'venue-2', organizationId: 'org-1'});

        // THEN no stale event or custom range leaks into the new tenant's report
        expect(result.current.filters).toEqual({...INITIAL_FILTERS, venueId: 'venue-2'});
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

        // THEN the selection is cleared and the new active venue becomes the scope
        expect(result.current.filters).toEqual({...INITIAL_FILTERS, venueId: 'venue-3'});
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
});
