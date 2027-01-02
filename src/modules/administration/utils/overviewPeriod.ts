import dayjs from 'dayjs';

import {countDays} from '@/utils/organizationAccess';

type PeriodKey = '7d' | '30d' | '90d' | '12m' | 'custom';

/** Whole days on the clock of this device, like every other time in Administration. */
export interface OverviewPeriod {
    key: PeriodKey;
    /** Such as "Last 30 days". */
    label: string;
    /** Such as "30 days", for what it is compared with. */
    length: string;
    /** `YYYY-MM-DD`, both included. */
    firstDay: string;
    lastDay: string;
    /** In milliseconds. The end is the first moment that no longer belongs to it. */
    start: number;
    end: number;
    /** The period just before it, of the same length, ends where this one starts. */
    previousStart: number;
}

const DAY_FORMAT = 'YYYY-MM-DD';
const DEFAULT_PERIOD = '30d';
/** There are no customers from before. While a year is typed it also passes through the year 202. */
const FIRST_DAY = '2020-01-01';

const DAYS = {'7d': 7, '30d': 30, '90d': 90} as const;

export const PERIOD_OPTIONS: readonly {key: Exclude<PeriodKey, 'custom'>; label: string}[] = [
    {key: '7d', label: 'Last 7 days'}, {key: '30d', label: 'Last 30 days'}, {key: '90d', label: 'Last 90 days'}, {key: '12m', label: 'Last 12 months'},
];

const isDay = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs(value).format(DAY_FORMAT) === value;

/** What is wrong with the days somebody chose, or `null`. */
export function findPeriodError(firstDay: string, lastDay: string, now: Date): string | null {
    if (!isDay(firstDay) || !isDay(lastDay)) return 'Enter both days';

    if (firstDay > lastDay) return 'The first day is after the last day';

    if (firstDay < FIRST_DAY) return 'The first day is too long ago';

    return lastDay > dayjs(now).format(DAY_FORMAT) ? 'The last day is in the future' : null;
}

function makeCustomPeriod(firstDay: string, lastDay: string): OverviewPeriod {
    const start = dayjs(firstDay);
    const end = dayjs(lastDay).add(1, 'day');
    const dayCount = end.diff(start, 'day');
    const from = start.format(start.isSame(lastDay, 'year') ? 'MMM D' : 'MMM D, YYYY');
    const to = dayjs(lastDay).format('MMM D, YYYY');

    return {
        key: 'custom', label: firstDay === lastDay ? to : `${from} – ${to}`, length: countDays(dayCount), firstDay, lastDay,
        start: start.valueOf(), end: end.valueOf(), previousStart: start.subtract(dayCount, 'day').valueOf(),
    };
}

/** Today counts as a whole day, so the numbers stay the same until midnight unless something happens. */
export function makePeriod(key: Exclude<PeriodKey, 'custom'>, now: Date): OverviewPeriod {
    const end = dayjs(now).startOf('day').add(1, 'day');
    const back = (times: number) => key === '12m' ? end.subtract(12 * times, 'month') : end.subtract(DAYS[key] * times, 'day');
    const start = back(1);

    return {
        key, label: PERIOD_OPTIONS.find((option) => option.key === key)!.label, length: key === '12m' ? '12 months' : countDays(DAYS[key]),
        firstDay: start.format(DAY_FORMAT), lastDay: dayjs(now).format(DAY_FORMAT),
        start: start.valueOf(), end: end.valueOf(), previousStart: back(2).valueOf(),
    };
}

/** From the address of the page. Anything that makes no sense there counts as the usual 30 days. */
export function parsePeriod(params: URLSearchParams, now: Date): OverviewPeriod {
    const key = params.get('period');

    if (key === 'custom') {
        const [from, to] = [params.get('from') ?? '', params.get('to') ?? ''];

        if (!findPeriodError(from, to, now)) return makeCustomPeriod(from, to);
    }

    return makePeriod(PERIOD_OPTIONS.find((option) => option.key === key)?.key ?? DEFAULT_PERIOD, now);
}

/** The usual period needs no mention in the address. */
export function toPeriodSearch(period: Pick<OverviewPeriod, 'key'> & Partial<Pick<OverviewPeriod, 'firstDay' | 'lastDay'>>): string {
    if (period.key === DEFAULT_PERIOD) return '';

    return period.key === 'custom' ? `?period=custom&from=${period.firstDay}&to=${period.lastDay}` : `?period=${period.key}`;
}
