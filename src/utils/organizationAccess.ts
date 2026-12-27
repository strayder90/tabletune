import dayjs from 'dayjs';

import type {Organization} from '@/types/firestore';

/** Free days of every new organization. */
export const TRIAL_DAYS = 30;

export type OrganizationAccess = 'trial' | 'active' | 'ended' | 'paused';

type TrialFields = Pick<Organization, 'trialStartedAt' | 'trialDays'>;

/** `null` until the owner has logged in for the first time. */
export function getTrialEnd({trialStartedAt, trialDays}: TrialFields): string | null {
    return trialStartedAt ? dayjs(trialStartedAt).add(trialDays, 'day').toISOString() : null;
}

/** What an organization may do now. Never stored, because a trial ends by itself. */
export function getOrganizationAccess(
    organization: TrialFields & Pick<Organization, 'status' | 'pausedAt'>, now: Date = new Date()
): OrganizationAccess {
    if (organization.pausedAt) return 'paused';

    if (organization.status === 'active') return 'active';

    const end = getTrialEnd(organization);

    return end && !dayjs(end).isAfter(now) ? 'ended' : 'trial';
}

/** Rounded up, so a day that has started still counts. */
export function daysLeft(until: string, now: Date = new Date()): number {
    return Math.max(0, Math.ceil(dayjs(until).diff(now, 'day', true)));
}

/** The new length of a trial. One that is over continues from now, or the extra days would partly lie in the past. */
export function extendedTrialDays(trial: TrialFields, extraDays: number, now: Date = new Date()): number {
    const end = getTrialEnd(trial);
    const missedDays = end ? Math.max(0, Math.ceil(dayjs(now).diff(end, 'day', true))) : 0;

    return trial.trialDays + missedDays + extraDays;
}
