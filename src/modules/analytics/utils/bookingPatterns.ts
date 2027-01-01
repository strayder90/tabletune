import {share} from '@modules/analytics/utils/share';
import type {AnalyticsBookingPatterns} from '@modules/analytics/types';
import type {ReportBooking} from '@/types/firestore';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = 24;
/** The chart begins where a night out ends, or the hours before and after midnight would stand at opposite ends. */
const FIRST_HOUR = 6;

/** Monday is 0. The day belongs to the calendar of the venue already, so no time zone may move it. `NaN` without a usable day. */
function weekdayOf(date: unknown): number {
    return typeof date === 'string' ? (new Date(`${date.slice(0, 10)}T00:00:00Z`).getUTCDay() + 6) % 7 : NaN;
}

/** `NaN` without a usable time, which bookings from older versions can have. */
function hourOf(time: unknown): number {
    return typeof time === 'string' ? Number(/^(\d{1,2}):\d{2}/.exec(time)?.[1] ?? NaN) : NaN;
}

/** When the guests of a report are booked for, and how many of them came without a reservation. */
export function buildBookingPatterns(reservations: readonly ReportBooking[]): AnalyticsBookingPatterns {
    const hours = new Array<number>(HOURS).fill(0);
    const weekdays = new Array<number>(WEEKDAYS.length).fill(0);
    let walkIns = 0;

    for (const {date, time, tag} of reservations) {
        const hour = hourOf(time);
        const weekday = weekdayOf(date);

        if (hour < HOURS) hours[hour]! += 1;

        if (weekday >= 0) weekdays[weekday]! += 1;

        if (tag === 'Walk-in') walkIns += 1;
    }

    const total = reservations.length;

    return {
        byHour: hours.map((_, index) => {
            const hour = (index + FIRST_HOUR) % HOURS;

            return {label: `${String(hour).padStart(2, '0')}:00`, count: hours[hour]!};
        }),
        byWeekday: WEEKDAYS.map((label, day) => ({label, count: weekdays[day]!})),
        bookingTypes: [
            {key: 'planned', label: 'Planned', count: total - walkIns, share: share(total - walkIns, total)},
            {key: 'walkIn', label: 'Walk-in', count: walkIns, share: share(walkIns, total)},
        ],
    };
}
