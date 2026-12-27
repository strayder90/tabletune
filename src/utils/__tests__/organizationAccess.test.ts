import {describe, expect, test} from 'vitest';

import {daysLeft, extendedTrialDays, getOrganizationAccess, getOrganizationLock, getTrialDaysLeft, getTrialEnd} from '@/utils/organizationAccess';

const NOW = new Date();
const inDays = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
const trial = {status: 'trial' as const, trialDays: 30, trialStartedAt: null as string | null, pausedAt: null as string | null};

describe('getOrganizationAccess', () => {
    test.each([
        ['waits for the first login', trial, 'trial'],
        ['runs on its last day', {...trial, trialStartedAt: inDays(-29.9)}, 'trial'],
        ['is over', {...trial, trialStartedAt: inDays(-30.1)}, 'ended'],
        ['is over, but a plan was activated', {...trial, status: 'active' as const, trialStartedAt: inDays(-90)}, 'active'],
        ['was turned off, whatever the plan says', {...trial, status: 'active' as const, pausedAt: inDays(-1)}, 'paused'],
    ])('%s', (_name, organization, access) => {
        expect(getOrganizationAccess(organization, NOW)).toBe(access);
    });
});

describe('daysLeft', () => {
    test('counts a started day as a whole one and never goes below zero', () => {
        expect(daysLeft(inDays(2.2), NOW)).toBe(3);
        expect(daysLeft(inDays(-2), NOW)).toBe(0);
    });
});

describe('getTrialDaysLeft', () => {
    test.each([
        ['has not begun', trial, null],
        ['began just now', {...trial, trialStartedAt: NOW.toISOString()}, 30],
        // Firebase sets the start, so on a device with a slow clock it lies ahead.
        ['began on a clock that is ahead', {...trial, trialStartedAt: inDays(0.01)}, 30],
        ['is on its last day', {...trial, trialStartedAt: inDays(-29.9)}, 1],
        ['is over', {...trial, trialStartedAt: inDays(-31)}, 0],
        ['was replaced by a plan', {...trial, status: 'active' as const, trialStartedAt: inDays(-5)}, null],
        ['was paused', {...trial, trialStartedAt: inDays(-5), pausedAt: inDays(-1)}, null],
    ])('for a trial that %s', (_name, organization, days) => {
        expect(getTrialDaysLeft(organization, NOW)).toBe(days);
    });
});

// Only a record that was written by hand can miss it. It must not take down the page of the owner, or the list of the admin.
test('a trial without a length has the usual one', () => {
    const {trialDays: _length, ...unknown} = {...trial, trialStartedAt: inDays(-10)};
    const organization = unknown as typeof trial;

    expect(getTrialDaysLeft(organization, NOW)).toBe(20);
    expect(extendedTrialDays(organization, 7, NOW)).toBe(37);
});

describe('extendedTrialDays', () => {
    test('adds to what is left of a running trial', () => {
        expect(extendedTrialDays({trialDays: 30, trialStartedAt: inDays(-10)}, 14, NOW)).toBe(44);
    });

    test('gives a trial that is long over all the extra days from now on', () => {
        const ended = {trialDays: 30, trialStartedAt: inDays(-50.5)};
        const trialDays = extendedTrialDays(ended, 7, NOW);

        expect(daysLeft(getTrialEnd({...ended, trialDays})!, NOW)).toBeGreaterThanOrEqual(7);
        expect(daysLeft(getTrialEnd({...ended, trialDays})!, NOW)).toBeLessThanOrEqual(8);
    });
});

describe('getOrganizationLock', () => {
    // Ends on 10 June 2026 at 20:00 in Greenwich, 22:00 in Belgrade.
    const trial = {status: 'trial' as const, trialDays: 30, trialStartedAt: '2026-05-11T20:00:00.000Z', createdAt: '2026-05-01T08:00:00.000Z', pausedAt: null};
    const lockAt = (now: string, changes = {}, timeZone = 'Europe/Belgrade') => getOrganizationLock({...trial, ...changes}, timeZone, new Date(now));

    test('lets a night of work finish: locks at 06:00 at the venue, not at the end of the trial', () => {
        expect(lockAt('2026-06-10T19:59:00Z')).toBeNull();
        expect(lockAt('2026-06-10T23:30:00Z')).toBeNull();
        expect(lockAt('2026-06-11T03:59:00Z')).toBeNull();
        expect(lockAt('2026-06-11T04:00:00Z')).toBe('ended');
    });

    test('follows the clock of the venue, not of the device', () => {
        expect(lockAt('2026-06-11T04:00:00Z', {}, 'America/New_York')).toBeNull();
        expect(lockAt('2026-06-11T10:00:00Z', {}, 'America/New_York')).toBe('ended');
    });

    test('a trial that ends at night locks the same morning', () => {
        const atNight = {trialStartedAt: '2026-05-12T01:00:00.000Z'};

        expect(lockAt('2026-06-11T03:59:00Z', atNight)).toBeNull();
        expect(lockAt('2026-06-11T04:00:00Z', atNight)).toBe('ended');
    });

    test('a pause counts at once, also for a customer with a plan', () => {
        expect(lockAt('2026-05-12T12:00:00Z', {pausedAt: '2026-05-12T11:59:00.000Z'})).toBe('paused');
        expect(lockAt('2026-05-12T12:00:00Z', {status: 'active', pausedAt: '2026-05-12T11:59:00.000Z'})).toBe('paused');
    });

    test('a plan has no end', () => {
        expect(lockAt('2030-01-01T12:00:00Z', {status: 'active'})).toBeNull();
    });

    test('stays closed until the owner has started the trial, also right after the approval', () => {
        expect(lockAt('2026-05-01T08:01:00Z', {trialStartedAt: null})).toBe('ended');
    });

    test('never locks a record from before the trial', () => {
        expect(lockAt('2030-01-01T12:00:00Z', {status: undefined, trialStartedAt: undefined, pausedAt: undefined})).toBeNull();
    });

    // `isInUse()` in firestore.rules refuses writes from 26 hours after the last day. An app that is still open then would
    // offer what the rules refuse. The dates cross both clock changes.
    test.each(['Europe/Belgrade', 'America/New_York', 'Asia/Tokyo', 'Pacific/Auckland', 'Pacific/Honolulu', 'Asia/Kolkata'])('is never later than the rules: %s', (timeZone) => {
        const HOUR = 60 * 60 * 1000;

        for (let start = Date.UTC(2026, 0, 1); start < Date.UTC(2027, 0, 1); start += 53 * HOUR) {
            const changes = {trialStartedAt: new Date(start).toISOString()};

            expect(lockAt(new Date(start + (30 * 24 + 26) * HOUR).toISOString(), changes, timeZone)).toBe('ended');
        }
    });
});
