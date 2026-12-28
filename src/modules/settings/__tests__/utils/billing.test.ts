import {describe, expect, test} from 'vitest';

import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {describeSubscription, exceededLimits} from '@modules/settings/utils/billing';
import type {Organization} from '@/types/firestore';

const NOW = new Date();
const inDays = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
const organization = (changes: Partial<Organization>) => ({status: 'trial', trialStartedAt: null, trialDays: 30, pausedAt: null, plan: null, ...changes}) as Organization;
const [basic] = BILLING_PLANS;

describe('describeSubscription', () => {
    test.each([
        ['no organization document', null, 'No plan yet', 'Not subscribed'],
        ['a trial that waits for the first login', organization({}), 'Free trial', 'Trial'],
        ['a running trial', organization({trialStartedAt: inDays(-3)}), 'Free trial', 'Trial'],
        ['a trial past its end', organization({trialStartedAt: inDays(-31)}), 'Free trial', 'Ended'],
        ['a chosen plan', organization({status: 'active', plan: 'pro'}), 'Pro', 'Active'],
        ['full access from before there were plans', organization({status: 'active'}), 'Full access', 'Active'],
        ['a paused organization', organization({status: 'active', plan: 'basic', pausedAt: inDays(-1)}), 'Basic', 'Paused'],
    ])('%s', (_name, value, plan, status) => {
        expect(describeSubscription(value, NOW)).toMatchObject({plan, status});
    });
});

// The switch promises "Save 10%" for every plan.
test.each(BILLING_PLANS)('a year of $name costs at least 10% less than 12 months', ({monthlyPrice, annualPrice}) => {
    expect(annualPrice).toBeLessThanOrEqual(monthlyPrice * 12 * 0.9);
});

describe('exceededLimits', () => {
    test('names only the limits that are passed, not the ones just reached', () => {
        expect(exceededLimits(basic, {venues: 2, users: 15, floorPlans: 3})).toEqual(['venues', 'floorPlans']);
    });

    test('never counts a number that is not known yet', () => {
        expect(exceededLimits(basic, {venues: undefined, users: 16, floorPlans: undefined})).toEqual(['users']);
    });
});
