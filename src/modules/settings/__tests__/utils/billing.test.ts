import {describe, expect, test} from 'vitest';

import {BILLING_PLANS} from '@modules/settings/constants/billingPlans';
import {daysLeft, describeSubscription, exceededLimits} from '@modules/settings/utils/billing';
import type {Organization} from '@/types/firestore';

const NOW = new Date();
const inDays = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
const organization = (changes: Partial<Organization>) => ({status: 'trial', trialEndsAt: null, ...changes}) as Organization;
const [basic] = BILLING_PLANS;

describe('describeSubscription', () => {
    test.each([
        ['no organization document', null, 'Not subscribed'],
        ['a running trial', organization({trialEndsAt: inDays(3)}), 'Trial'],
        ['a trial past its end', organization({trialEndsAt: inDays(-1)}), 'Ended'],
        ['a trial without an end', organization({}), 'Trial'],
        ['an active organization', organization({status: 'active'}), 'Active'],
        ['a suspended organization', organization({status: 'suspended'}), 'Paused'],
        ['a cancelled organization', organization({status: 'cancelled'}), 'Cancelled'],
    ])('%s', (_name, value, status) => {
        expect(describeSubscription(value, NOW).status).toBe(status);
    });
});

describe('daysLeft', () => {
    test('counts a started day as a whole one and never goes below zero', () => {
        expect(daysLeft(inDays(2.2), NOW)).toBe(3);
        expect(daysLeft(inDays(-2), NOW)).toBe(0);
    });
});

describe('exceededLimits', () => {
    test('names only the limits that are passed, not the ones just reached', () => {
        expect(exceededLimits(basic, {venues: 2, users: 12, floorPlans: 3})).toEqual(['venues', 'floorPlans']);
    });

    test('never counts a number that is not known yet', () => {
        expect(exceededLimits(basic, {venues: undefined, users: 13, floorPlans: undefined})).toEqual(['users']);
    });
});
