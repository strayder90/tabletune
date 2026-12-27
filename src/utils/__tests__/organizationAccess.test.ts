import {describe, expect, test} from 'vitest';

import {daysLeft, extendedTrialDays, getOrganizationAccess, getTrialDaysLeft, getTrialEnd} from '@/utils/organizationAccess';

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
