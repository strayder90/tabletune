import {useCallback, useLayoutEffect, useMemo, useRef, useState} from 'react';

import type {AnalyticsDateRange, AnalyticsFilters, AnalyticsPresetKey} from '@modules/analytics/types';
import {resolveAnalyticsDateRange} from '@modules/analytics/utils/analyticsDates';

export interface UseAnalyticsFiltersResult {
    filters: AnalyticsFilters;
    range: AnalyticsDateRange | null;
    rangeError: string | null;
    setPreset: (preset: AnalyticsPresetKey) => void;
    setEvent: (eventId: string) => void;
    setCustomStart: (value: string) => void;
    setCustomEnd: (value: string) => void;
}

const INITIAL_FILTERS: AnalyticsFilters = {
    preset: 'thisWeek',
    eventId: 'all',
    customStart: '',
    customEnd: '',
};

const CUSTOM_RANGE_ERROR = 'Enter a valid start date, end date, and ordering.';

/**
 * Owns filter state and the derived date range for the analytics page.
 *
 * The tenant IDs are optional only so standalone consumers can still mount the
 * hook; the page always supplies them. Once a tenant has resolved, switching
 * venue or organization resets every filter to `INITIAL_FILTERS` — a selection
 * made for one tenant must never silently filter another tenant's report.
 */
export function useAnalyticsFilters(venueId?: string, organizationId?: string): UseAnalyticsFiltersResult {
    const [filters, setFilters] = useState<AnalyticsFilters>(INITIAL_FILTERS);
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

        if (previousTenantKey !== null && previousTenantKey !== tenantKey) {
            setFilters(INITIAL_FILTERS);
        }
    }, [venueId, organizationId]);

    const range = useMemo(() => resolveAnalyticsDateRange(filters), [filters]);
    const rangeError = filters.preset === 'custom' && !range ? CUSTOM_RANGE_ERROR : null;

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

    return {filters, range, rangeError, setPreset, setEvent, setCustomStart, setCustomEnd};
}
