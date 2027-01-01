import {describe, expect, test} from 'vitest';

import {daysAgo, makeOrganization, makeOwner, makePayment} from '@modules/administration/__tests__/fixtures';
import {filterCustomers, getCustomerActions, getPlanRequests, getWelcomeStatus, toCustomers} from '@modules/administration/utils/customers';
import type {Organization} from '@/types/firestore';

const customer = (changes: Partial<Organization>, owners = [makeOwner('Retro', 'Mila')]) => toCustomers(
    [makeOrganization('Retro', changes)], owners, [{id: 'Retro', organizationName: 'Retro', entries: []}]
)[0]!;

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

    test('says nothing about payments that are not loaded, which is not the same as none', () => {
        const paying = makeOrganization('Retro', {status: 'active', plan: 'pro'});

        expect(toCustomers([paying], [], [])[0]).toMatchObject({payments: undefined, paymentStatus: null});
        expect(customer({status: 'active', plan: 'pro'})).toMatchObject({payments: [], paymentStatus: 'pending'});
    });

    test('still shows an organization whose owner cannot be found', () => {
        expect(customer({}, [])).toMatchObject({owner: undefined, ownerName: '—'});
    });
});

test('an owner with a broken profile does not break the search for everybody', () => {
    const customers = toCustomers([makeOrganization('Retro'), makeOrganization('Skyline')], [
        {...makeOwner('Retro', 'Mila'), email: 5 as unknown as string}, makeOwner('Skyline', 'Sara'),
    ], []);

    expect(filterCustomers(customers, 'sara@', null).map(({organization}) => organization.id)).toEqual(['Skyline']);
});

describe('getCustomerActions', () => {
    test.each([
        ['an owner who never logged in', {trialStartedAt: null}, ['delete', 'sendPasswordEmail', 'welcome', 'pause', 'extend', 'activate']],
        ['one whose welcome message is marked as sent', {trialStartedAt: null, welcomeSentAt: daysAgo(1)}, ['delete', 'sendPasswordEmail', 'pause', 'extend', 'activate']],
        ['a trial', {}, ['delete', 'pause', 'extend', 'activate']],
        ['a customer with a plan', {status: 'active' as const, plan: 'pro' as const}, ['delete', 'pause', 'activate', 'recordPayment']],
        ['a paused customer', {pausedAt: daysAgo(1)}, ['delete', 'resume', 'activate']],
    ])('%s', (_name, changes, actions) => {
        expect(getCustomerActions(customer(changes))).toEqual(actions);
    });

    test.each([
        ['paid', daysAgo(-5), false],
        ['overdue', daysAgo(5), true],
    ])('a customer who is %s: mark as paid', (_status, paidUntil, offered) => {
        const payments = [{id: 'Retro', organizationName: 'Retro', entries: [makePayment('one', {paidUntil})]}];
        const [paying] = toCustomers([makeOrganization('Retro', {status: 'active', plan: 'pro'})], [], payments);

        expect(getCustomerActions(paying!).includes('recordPayment')).toBe(offered);
    });
});

test.each([
    ['a new customer', {trialStartedAt: null}, 'pending'],
    ['one whose message is marked as sent', {trialStartedAt: null, welcomeSentAt: daysAgo(1)}, 'sent'],
    ['one who logged in after it', {trialStartedAt: daysAgo(1), welcomeSentAt: daysAgo(2)}, 'sent'],
    ['one who has logged in without it', {trialStartedAt: daysAgo(1)}, null],
    ['one with a plan before the first login', {trialStartedAt: null, status: 'active' as const, plan: 'pro' as const}, null],
    ['a paused one', {trialStartedAt: null, pausedAt: daysAgo(1)}, null],
])('%s: the state of the welcome message', (_name, changes, expected) => {
    expect(getWelcomeStatus(customer(changes))).toBe(expected);
});

test('whoever asked for a plan first is answered first', () => {
    const asked = (id: string, days: number) => makeOrganization(id, {requestedPlan: 'pro', planRequestedAt: daysAgo(days)});
    const customers = toCustomers([asked('second', 2), makeOrganization('nothing'), asked('first', 5), asked('third', 1)], [], []);

    expect(getPlanRequests(customers).map(({organization}) => organization.id)).toEqual(['first', 'second', 'third']);
});

test('customers and plan requests without a date come last and first, and are not lost', () => {
    const undated = {createdAt: undefined as unknown as string, requestedPlan: 'pro' as const, planRequestedAt: undefined};
    const customers = toCustomers([makeOrganization('Old', undated), makeOrganization('New', {requestedPlan: 'pro', planRequestedAt: daysAgo(1)})], [], []);

    expect(customers.map(({organization}) => organization.name)).toEqual(['New', 'Old']);
    expect(getPlanRequests(customers).map(({organization}) => organization.name)).toEqual(['Old', 'New']);
});

test('organizations from before the dates were kept come last among the customers, and first among those who wait for a plan', () => {
    const undated = {createdAt: undefined, planRequestedAt: undefined} as unknown as Partial<Organization>;
    const customers = toCustomers([
        makeOrganization('Oldest', {...undated, requestedPlan: 'pro'}), makeOrganization('Retro', {createdAt: daysAgo(2), requestedPlan: 'pro', planRequestedAt: daysAgo(1)}),
        makeOrganization('Undated', undated),
    ], [], []);

    expect(customers.map(({organization}) => organization.name)[0]).toBe('Retro');
    expect(getPlanRequests(customers).map(({organization}) => organization.name)).toEqual(['Oldest', 'Retro']);
});
