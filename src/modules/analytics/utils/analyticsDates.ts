import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';

import {addLocalDays, getStartOfDay, getVenueToday, resolveVenueTimeZone} from '@/utils/venue-time';
import type {AnalyticsDateRange, AnalyticsFilters} from '@modules/analytics/types';

// Extended here rather than at app bootstrap: only analytics uses ISO weeks.
dayjs.extend(isoWeek);

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Longer than any report needs. While a year is typed it passes through the year 202, which would be a report of 1,800 years. */
const MOST_DAYS = 3_660;

/**
 * Finds the day of a range on which something was made, counted from zero, or -1 outside of it. Works out when each day of
 * the venue begins once, so that a booking costs a few comparisons and not a calculation with time zones.
 */
export function createDayFinder({start, dayCount, timeZone: configured}: AnalyticsDateRange): (createdAt: string) => number {
    const {timeZone} = resolveVenueTimeZone(configured);
    // One more than there are days: the last one ends where the next begins.
    const begins = Array.from({length: dayCount + 1}, (_, day) => getStartOfDay(addLocalDays(start, day), timeZone));

    return (createdAt) => {
        if (typeof createdAt !== 'string' || !(createdAt >= begins[0]! && createdAt < begins[dayCount]!)) return -1;
        let low = 0;
        let high = dayCount;

        while (high - low > 1) {
            const middle = (low + high) >> 1;

            if (createdAt >= begins[middle]!) low = middle;
            else high = middle;
        }

        return low;
    };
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
 * "Today" is the one of the venue. Returns `null` for an invalid/incomplete custom range so callers can render
 * inline validation and suppress every query.
 */
export function resolveAnalyticsDateRange(
    filters: AnalyticsFilters,
    now: Date = new Date(),
    timeZone?: string
): AnalyticsDateRange | null {
    const today = dayjs(getVenueToday(resolveVenueTimeZone(timeZone).timeZone, now));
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

            if (end.isBefore(start, 'day') || end.diff(start, 'day') >= MOST_DAYS) {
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
        timeZone,
    };
}
