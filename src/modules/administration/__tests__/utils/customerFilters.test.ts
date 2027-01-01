import {describe, expect, test} from 'vitest';

import {makeOrganization, makePayment} from '@modules/administration/__tests__/fixtures';
import {getAttentionItems} from '@modules/administration/utils/attention';
import {applyCustomerFilters, describeFilters, getCustomersPath, needsPayments, parseCustomerFilters} from '@modules/administration/utils/customerFilters';
import type {CustomerFilters} from '@modules/administration/utils/customerFilters';
import {toCustomers} from '@modules/administration/utils/customers';
import {countAttention, countCustomers} from '@modules/administration/utils/overviewMetrics';
import {makePeriod} from '@modules/administration/utils/overviewPeriod';
import type {Organization} from '@/types/firestore';

const NOW = new Date(2026, 2, 31, 15, 20);
const inDays = (days: number) => new Date(NOW.getTime() + days * 24 * 3_600_000).toISOString();
const parse = (search: string) => parseCustomerFilters(new URLSearchParams(search));
const NONE = parse('');

const people: [string, Partial<Organization>, paidUntil?: number][] = [
    ['renews-late', {status: 'active', plan: 'pro', welcomeSentAt: inDays(-9)}, 20],
    ['renews-soon', {status: 'active', plan: 'pro', welcomeSentAt: inDays(-9)}, 2],
    ['overdue-new', {status: 'active', plan: 'pro', welcomeSentAt: inDays(-9)}, -1],
    ['overdue-old', {status: 'active', plan: 'pro', welcomeSentAt: inDays(-9)}, -9],
    ['pending', {status: 'active', plan: 'pro', welcomeSentAt: inDays(-9)}],
    ['trial-late', {trialStartedAt: inDays(-24), welcomeSentAt: inDays(-9)}],
    ['trial-first', {trialStartedAt: inDays(-28), welcomeSentAt: inDays(-9)}],
    ['trial-new', {trialStartedAt: inDays(-1), welcomeSentAt: inDays(-9)}],
    ['not-begun', {trialStartedAt: null}],
    ['paused', {status: 'active', plan: 'pro', pausedAt: inDays(-1), welcomeSentAt: inDays(-9)}, 5],
];
const customers = toCustomers(people.map(([id, changes]) => makeOrganization(id, {createdAt: inDays(-60), ...changes})), [], people.map(([id, , paidUntil]) => ({
    id, organizationName: id, entries: paidUntil === undefined ? [] : [makePayment(id, {paidUntil: inDays(paidUntil)})],
})), NOW);
const find = (search: string) => applyCustomerFilters(customers, parse(search), NOW).map(({organization}) => organization.id);

describe('applyCustomerFilters', () => {
    test.each([
        ['access=active&payment=paid', ['renews-late', 'renews-soon']],
        ['access=trial&started=yes', ['trial-late', 'trial-first', 'trial-new']],
        ['access=trial', ['trial-late', 'trial-first', 'trial-new', 'not-begun']],
        ['access=paused', ['paused']],
        ['trialEnding=7', ['trial-first', 'trial-late']],
        ['trialEnding=3', ['trial-first']],
        ['renewingWithin=30', ['renews-soon', 'renews-late']],
        ['renewingWithin=7', ['renews-soon']],
        ['payment=overdue', ['overdue-old', 'overdue-new']],
        ['payment=pending', ['pending']],
        ['welcome=pending', ['not-begun']],
        ['access=paused&trialEnding=7', []],
    ])('%s', (search, ids) => {
        expect(find(search)).toEqual(ids);
    });

    test('without a filter everybody stays, in the same order', () => {
        expect(find('')).toEqual(people.map(([id]) => id));
    });
});

test('every line of "Needs attention" opens as many customers as it counts', () => {
    const counts = countCustomers(customers, makePeriod('30d', NOW), NOW);
    const items = getAttentionItems(countAttention({requests: [], counts, support: undefined, arePaymentsKnown: true}));
    const lists = items.filter(({path}) => path.startsWith('/administration/customers'));

    expect(lists.map(({key}) => key)).toEqual(['welcome', 'trials', 'overdue']);

    for (const {path, count} of lists) expect(find(path.split('?')[1]!)).toHaveLength(count);
    expect(items.every(({count}) => count > 0)).toBe(true);
});

describe('the address', () => {
    test.each(['access=vip', 'payment=maybe', 'trialEnding=0', 'trialEnding=-7', 'trialEnding=7.5', 'trialEnding=999', 'trialEnding=1e2', 'renewingWithin=abc', 'started=no', 'welcome=1'])(
        '%s filters nothing', (search) => {
            expect(parse(search)).toEqual(NONE);
        }
    );

    test('comes back from it as it was', () => {
        const filters: CustomerFilters = {access: 'active', started: null, payment: 'paid', trialEnding: null, renewingWithin: 30, welcome: 'pending'};
        const path = getCustomersPath(filters, 'Ana & co');

        expect(parse(path.split('?')[1]!)).toEqual(filters);
        expect(new URLSearchParams(path.split('?')[1]).get('search')).toBe('Ana & co');
        expect(getCustomersPath({})).toBe('/administration/customers');
    });
});

test('only filters about money need the payments of everybody', () => {
    expect([parse('payment=paid'), parse('renewingWithin=30'), parse('access=active'), parse('trialEnding=7')].map(needsPayments)).toEqual([true, true, false, false]);
});

test('names each filter that no card above the list shows', () => {
    expect(describeFilters(parse('access=trial&started=yes&payment=overdue&trialEnding=1&renewingWithin=30&welcome=pending')).map(({label}) => label)).toEqual([
        'Trial has begun', 'Payment: Overdue', 'Trial ends within 1 day', 'Paid time ends within 30 days', 'Welcome email pending',
    ]);
    expect(describeFilters(parse('access=trial'))).toEqual([]);
});
