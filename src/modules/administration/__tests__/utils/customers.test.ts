import {describe, expect, test} from 'vitest';

import {daysAgo, makeOrganization, makeOwner} from '@modules/administration/__tests__/fixtures';
import {filterCustomers, getCustomerActions, getPlanRequests, toCustomers} from '@modules/administration/utils/customers';
import type {Organization} from '@/types/firestore';

const customer = (changes: Partial<Organization>, owners = [makeOwner('Retro', 'Mila')]) => toCustomers([makeOrganization('Retro', changes)], owners)[0]!;

describe('toCustomers', () => {
    test.each([
        ['a trial before the first login', {trialStartedAt: null}, 'Starts with the first login'],
        ['a running trial', {trialStartedAt: daysAgo(5.5)}, '25 days left'],
        ['the last day', {trialStartedAt: daysAgo(29.5)}, '1 day left'],
        ['a trial that just ended', {trialStartedAt: daysAgo(30.1)}, 'Ended today'],
        ['a trial that ended a while ago', {trialStartedAt: daysAgo(35.5)}, 'Ended 5 days ago'],
        ['a plan', {status: 'active' as const, plan: 'pro' as const}, 'No end date'],
        ['a pause', {status: 'active' as const, pausedAt: daysAgo(1)}, 'Paused by you'],
    ])('describes the access of %s', (_name, changes, label) => {
        expect(customer(changes).accessLabel).toBe(label);
    });

    test('shows the plan somebody waits for instead of the one they have', () => {
        expect(customer({plan: 'basic', requestedPlan: 'pro'}).planLabel).toBe('Pro requested');
        expect(customer({plan: 'basic'}).planLabel).toBe('Basic');
    });

    test('still shows an organization whose owner cannot be found', () => {
        expect(customer({}, [])).toMatchObject({owner: undefined, ownerName: '—'});
    });
});

test('an owner with a broken profile does not break the search for everybody', () => {
    const customers = toCustomers([makeOrganization('Retro'), makeOrganization('Skyline')], [
        {...makeOwner('Retro', 'Mila'), email: 5 as unknown as string}, makeOwner('Skyline', 'Sara'),
    ]);

    expect(filterCustomers(customers, 'sara@', null).map(({organization}) => organization.id)).toEqual(['Skyline']);
});

describe('getCustomerActions', () => {
    test.each([
        ['an owner who never logged in', {trialStartedAt: null}, ['sendPasswordEmail', 'pause', 'extend', 'activate']],
        ['a trial', {}, ['pause', 'extend', 'activate']],
        ['a customer with a plan', {status: 'active' as const, plan: 'pro' as const}, ['pause', 'activate']],
        ['a paused customer', {pausedAt: daysAgo(1)}, ['resume', 'activate']],
    ])('%s', (_name, changes, actions) => {
        expect(getCustomerActions(customer(changes))).toEqual(actions);
    });
});

test('whoever asked for a plan first is answered first', () => {
    const asked = (id: string, days: number) => makeOrganization(id, {requestedPlan: 'pro', planRequestedAt: daysAgo(days)});
    const customers = toCustomers([asked('second', 2), makeOrganization('nothing'), asked('first', 5), asked('third', 1)], []);

    expect(getPlanRequests(customers).map(({organization}) => organization.id)).toEqual(['first', 'second', 'third']);
});
