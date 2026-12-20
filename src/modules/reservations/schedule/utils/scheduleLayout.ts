export type ScheduleView = 'day' | 'week' | 'month';

const MINUTE_MS = 60_000;

/** Calendar dates are venue-local YYYY-MM-DD values. UTC is used only for date arithmetic. */
export function shiftScheduleDate(date: string, days: number): string {
    const result = new Date(`${date}T12:00:00Z`);
    result.setUTCDate(result.getUTCDate() + days);

    return result.toISOString().slice(0, 10);
}

export function shiftSchedulePeriod(date: string, view: ScheduleView, direction: -1 | 1): string {
    if (view === 'day') return shiftScheduleDate(date, direction);

    if (view === 'week') return shiftScheduleDate(date, direction * 7);

    const result = new Date(`${date}T12:00:00Z`);
    const day = result.getUTCDate();
    result.setUTCDate(1);
    result.setUTCMonth(result.getUTCMonth() + direction);
    const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
    result.setUTCDate(Math.min(day, lastDay));

    return result.toISOString().slice(0, 10);
}

export function schedulePeriodDates(date: string, view: ScheduleView): string[] {
    if (view === 'day') return [date];
    const current = new Date(`${date}T12:00:00Z`);

    if (view === 'week') {
        const monday = shiftScheduleDate(date, -((current.getUTCDay() + 6) % 7));

        return Array.from({length: 7}, (_, index) => shiftScheduleDate(monday, index));
    }

    const first = `${date.slice(0, 7)}-01`;
    const weekday = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
    const start = shiftScheduleDate(first, -weekday);

    return Array.from({length: 42}, (_, index) => shiftScheduleDate(start, index));
}

export function scheduleBlockPosition(start: number, end: number, windowStart: number, windowEnd: number) {
    if (![start, end, windowStart, windowEnd].every(Number.isFinite)) return null;

    const visibleStart = Math.max(start, windowStart);
    const visibleEnd = Math.min(end, windowEnd);

    if (visibleEnd <= visibleStart || windowEnd <= windowStart) return null;

    return {
        top: (visibleStart - windowStart) / MINUTE_MS,
        height: (visibleEnd - visibleStart) / MINUTE_MS,
    };
}

export function formatScheduleTime(instant: number, timeZone: string): string {
    return new Intl.DateTimeFormat('en-GB', {
        timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(instant);
}

export function formatScheduleDate(date: string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat('en-GB', {...options, timeZone: 'UTC'})
        .format(new Date(`${date}T12:00:00Z`));
}
