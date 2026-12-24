import type {VenueServiceHours} from '@/types/firestore';

const HOUR_MS = 3_600_000;

/** Start and end of an event as stored, for a venue in UTC. By default it started an hour ago and runs three more. */
export function eventTimes(startsInHours: number = -1, lastsHours: number = 4): {startDate: string; endDate: string} {
    const at = (hours: number) => new Date(Date.now() + hours * HOUR_MS).toISOString().slice(0, 19);

    return {startDate: at(startsInHours), endDate: at(startsInHours + lastsHours)};
}

/** Noon today in UTC: far enough from midnight for tests that depend on working hours. */
export function noonToday(): number {
    return new Date().setUTCHours(12, 0, 0, 0);
}

/** The same working hours on every day of the week. */
export function openEveryDay(opens: string, closes: string): VenueServiceHours {
    const periods = [{opens, closes}];

    return {
        monday: periods, tuesday: periods, wednesday: periods, thursday: periods, friday: periods, saturday: periods, sunday: periods,
    };
}
