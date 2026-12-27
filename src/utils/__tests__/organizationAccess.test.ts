import {describe, expect, test} from 'vitest';

import {daysLeft, extendedTrialDays, getOrganizationAccess, getTrialEnd} from '@/utils/organizationAccess';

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
