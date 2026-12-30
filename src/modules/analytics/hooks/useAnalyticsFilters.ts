import {useCallback, useLayoutEffect, useMemo, useRef, useState} from 'react';
import dayjs from 'dayjs';

import type {AnalyticsDateRange, AnalyticsFilters, AnalyticsPresetKey, AnalyticsVenueScope} from '@modules/analytics/types';
import {resolveAnalyticsDateRange} from '@modules/analytics/utils/analyticsDates';

export interface UseAnalyticsFiltersResult {
    filters: AnalyticsFilters;
    range: AnalyticsDateRange | null;
    rangeError: string | null;
    setVenue: (venueId: string) => void;
    setPreset: (preset: AnalyticsPresetKey) => void;
    setEvent: (eventId: string) => void;
    setCustomStart: (value: string) => void;
    setCustomEnd: (value: string) => void;
}

function createInitialFilters(venueId?: string): AnalyticsFilters {
    const today = dayjs().startOf('day');

    return {
        venueId: venueId ?? '',
        preset: 'thisWeek',
        eventId: 'all',
        // Kept as convenient defaults when the user switches to custom range.
        customStart: today.format('YYYY-MM-DD'),
        customEnd: today.add(1, 'day').format('YYYY-MM-DD'),
    };
}

const NO_VENUES: readonly AnalyticsVenueScope[] = [];
const CUSTOM_RANGE_ERROR = 'Enter a valid start and end date, in this order and at most ten years apart.';

/**
 * Owns filter state and the derived date range for the analytics page.
 *
 * `venueId` is a page-local scope: changing it re-scopes the report without
 * changing the globally active venue. The days are those of that venue's calendar. Only a REAL tenant switch (the active
 * venue id or organization changing) resets every filter — a selection made
 * for one tenant must never silently filter another tenant's report.
 */
export function useAnalyticsFilters(
    venueId?: string,
    organizationId?: string,
    venues: readonly Pick<AnalyticsVenueScope, 'id' | 'timeZone'>[] = NO_VENUES
): UseAnalyticsFiltersResult {
    const [filters, setFilters] = useState<AnalyticsFilters>(() => createInitialFilters());
    const previousTenantRef = useRef<string | null>(null);

    // Layout effect (not useEffect) so a stale event/custom range never paints
    // once against the newly selected tenant's data.
    useLayoutEffect(() => {
        // A partially resolved tenant is not a switch: wait until both IDs are
        // available so the initial venue resolution does not wipe user input.
        if (!venueId || !organizationId) {
            return;
        }

        const tenantKey = `${venueId}|${organizationId}`;
        const previousTenantKey = previousTenantRef.current;
        previousTenantRef.current = tenantKey;

        if (previousTenantKey === null) {
            // First resolution: keep any user input, just default the scope.
            setFilters((previous) => ({...previous, venueId: previous.venueId || venueId}));
        } else if (previousTenantKey !== tenantKey) {
            setFilters(createInitialFilters(venueId));
        }
    }, [venueId, organizationId]);

    const timeZone = venues.find(({id}) => id === filters.venueId)?.timeZone;
    const range = useMemo(() => resolveAnalyticsDateRange(filters, new Date(), timeZone), [filters, timeZone]);
    const rangeError = filters.preset === 'custom' && !range ? CUSTOM_RANGE_ERROR : null;

    const setVenue = useCallback((nextVenueId: string) => {
        // A new venue has a different event catalogue; the date window survives.
        setFilters((previous) => ({...previous, venueId: nextVenueId, eventId: 'all'}));
    }, []);
    const setPreset = useCallback((preset: AnalyticsPresetKey) => {
        setFilters((previous) => ({...previous, preset}));
    }, []);
    const setEvent = useCallback((eventId: string) => {
        setFilters((previous) => ({...previous, eventId}));
    }, []);
    const setCustomStart = useCallback((customStart: string) => {
        setFilters((previous) => ({...previous, customStart}));
    }, []);
    const setCustomEnd = useCallback((customEnd: string) => {
        setFilters((previous) => ({...previous, customEnd}));
    }, []);

    return {filters, range, rangeError, setVenue, setPreset, setEvent, setCustomStart, setCustomEnd};
}
