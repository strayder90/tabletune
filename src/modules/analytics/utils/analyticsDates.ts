import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

import type {AnalyticsDateRange, AnalyticsFilters} from '@modules/analytics/types';

// Extended here rather than at app bootstrap: only analytics uses ISO weeks.
dayjs.extend(isoWeek);

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Formats any supported date input as the browser-local `YYYY-MM-DD` key. */
export function toDateKey(value: string | Date): string {
    return dayjs(value).format('YYYY-MM-DD');
}

function isValidDateKey(value: string): boolean {
    if (!DATE_KEY_PATTERN.test(value)) {
        return false;
    }

    // dayjs normalizes impossible dates (e.g. 2026-02-30), so round-tripping
    // rejects them without pulling in the customParseFormat plugin.
    return dayjs(value).format('YYYY-MM-DD') === value;
}

/**
 * Resolves the active filter preset into a zero-fillable, inclusive date range.
 *
 * Returns `null` for an invalid/incomplete custom range so callers can render
 * inline validation and suppress every query.
 */
export function resolveAnalyticsDateRange(
    filters: AnalyticsFilters,
    now: string | Date = new Date()
): AnalyticsDateRange | null {
    const today = dayjs(now).startOf('day');
    let start;
    let end;

    switch (filters.preset) {
        case 'thisWeek':
            start = today.startOf('isoWeek');
            end = today;
            break;
        case 'lastWeek':
            start = today.startOf('isoWeek').subtract(1, 'week');
            end = start.endOf('isoWeek');
            break;
        case 'thisMonth':
            start = today.startOf('month');
            end = today;
            break;
        case 'lastMonth':
            start = today.subtract(1, 'month').startOf('month');
            end = start.endOf('month');
            break;
        case 'custom': {
            if (!isValidDateKey(filters.customStart) || !isValidDateKey(filters.customEnd)) {
                return null;
            }

            start = dayjs(filters.customStart).startOf('day');
            end = dayjs(filters.customEnd).startOf('day');

            if (end.isBefore(start, 'day')) {
                return null;
            }

            break;
        }
        default:
            return null;
    }

    const startDate = start.format('YYYY-MM-DD');
    const endDate = end.format('YYYY-MM-DD');

    return {
        start: startDate,
        end: endDate,
        dayCount: end.diff(start, 'day') + 1,
    };
}
