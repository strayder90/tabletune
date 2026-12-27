import dayjs from 'dayjs';

import type {Organization} from '@/types/firestore';
import {addLocalDays, instantToVenueParts, venueLocalToInstant} from '@/utils/venue-time';

/** Free days of every new organization. */
export const TRIAL_DAYS = 30;
/** From here on the owner is also warned on the Overview. */
export const TRIAL_WARNING_DAYS = 7;
/** When the app locks after a trial, on the clock of the venue: never in the middle of a night of work. */
export const LOCK_TIME = '06:00';

export type OrganizationAccess = 'trial' | 'active' | 'ended' | 'paused';

type TrialFields = Pick<Organization, 'trialStartedAt' | 'trialDays'>;

/** A record written by hand can miss the length. */
const getTrialLength = ({trialDays}: Pick<TrialFields, 'trialDays'>): number => trialDays ?? TRIAL_DAYS;

/** `null` until the owner has logged in for the first time. */
export function getTrialEnd(trial: TrialFields): string | null {
    return trial.trialStartedAt ? dayjs(trial.trialStartedAt).add(getTrialLength(trial), 'day').toISOString() : null;
}

/** What an organization may do now. Never stored, because a trial ends by itself. */
export function getOrganizationAccess(
    organization: TrialFields & Pick<Organization, 'status' | 'pausedAt'>, now: Date = new Date()
): OrganizationAccess {
    if (organization.pausedAt) return 'paused';

    // Also a record from before the trial, which has no status.
    if (organization.status !== 'trial') return 'active';

    const end = getTrialEnd(organization);

    return end && !dayjs(end).isAfter(now) ? 'ended' : 'trial';
}

type LockFields = TrialFields & Pick<Organization, 'status' | 'pausedAt'>;

/**
 * Why nobody of the organization can work, or `null`. A pause counts at once, a trial from the first 06:00 after its end.
 *
 * A trial that the owner has not started yet is closed too: the app starts it at their first login. `isInUse()` in
 * `firestore.rules` decides the same way, but up to a day later, because rules know no time zones.
 */
export function getOrganizationLock(organization: LockFields, timeZone: string, now: Date = new Date()): 'paused' | 'ended' | null {
    const access = getOrganizationAccess(organization, now);
    const end = getTrialEnd(organization);

    if (access === 'paused') return 'paused';

    if (access === 'trial' && !end) return 'ended';

    if (access !== 'ended' || !end) return null;

    const {date, time} = instantToVenueParts(end, timeZone);
    const lockDate = time <= LOCK_TIME ? date : addLocalDays(date, 1);

    return now >= new Date(venueLocalToInstant(lockDate, LOCK_TIME, timeZone, 'earlier')) ? 'ended' : null;
}

/** Rounded up, so a day that has started still counts. */
export function daysLeft(until: string, now: Date = new Date()): number {
    return Math.max(0, Math.ceil(dayjs(until).diff(now, 'day', true)));
}

/** "1 day", "24 days" */
export function countDays(days: number): string {
    return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/** The free days that are left, 0 once they are over. `null` when no trial is running: not begun, paused, or on a plan. */
export function getTrialDaysLeft(organization: TrialFields & Pick<Organization, 'status' | 'pausedAt'>, now: Date = new Date()): number | null {
    const access = getOrganizationAccess(organization, now);
    const end = getTrialEnd(organization);

    // Never more than there are: Firebase sets the start, and the clock of this device can be behind.
    return end && (access === 'trial' || access === 'ended') ? Math.min(daysLeft(end, now), getTrialLength(organization)) : null;
}

/** The new length of a trial. One that is over continues from now, or the extra days would partly lie in the past. */
export function extendedTrialDays(trial: TrialFields, extraDays: number, now: Date = new Date()): number {
    const end = getTrialEnd(trial);
    const missedDays = end ? Math.max(0, Math.ceil(dayjs(now).diff(end, 'day', true))) : 0;

    return getTrialLength(trial) + missedDays + extraDays;
}
