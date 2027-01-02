import dayjs from 'dayjs';
import {describe, expect, test} from 'vitest';

import {makeOrganization, makePayment, makeRequest} from '@modules/administration/__tests__/fixtures';
import {toCustomers} from '@modules/administration/utils/customers';
import {
    buildActivity, countAttention, countCalendarDays, countCustomers, describeChange, getRenewals, listReceivedPayments, sumPayments, totalReceived,
} from '@modules/administration/utils/overviewMetrics';
import {makePeriod, parsePeriod} from '@modules/administration/utils/overviewPeriod';
import {toPaidTimes} from '@modules/administration/utils/payments';
import type {CustomerPayments, Organization, Payment} from '@/types/firestore';
import {summarizePayments} from '@/utils/paymentSummary';

const NOW = new Date(2026, 2, 31, 15, 20);
/** On the clock of this device, some days before or after now. */
const inDays = (days: number, hour = 12) => new Date(2026, 2, 31 + days, hour).toISOString();
const PERIOD = makePeriod('30d', NOW);

const plan: Partial<Organization> = {status: 'active', plan: 'pro', welcomeSentAt: inDays(-50)};
const paid = (id: string, paidUntil: string, changes: Partial<Payment> = {}): CustomerPayments => ({id, organizationName: id, entries: [makePayment(id, {paidUntil, ...changes})]});
const customersOf = (organizations: Organization[], payments?: CustomerPayments[]) =>
    toCustomers(organizations, [], toPaidTimes(organizations, payments && summarizePayments(payments)), NOW);
const totalOf = (payments: CustomerPayments[]) => totalReceived(summarizePayments(payments), PERIOD);

describe('countCustomers', () => {
    test('counts each customer where they belong, and nobody who is paused as paying or on trial', () => {
        const customers = customersOf([
            makeOrganization('paying', plan),
            makeOrganization('overdue', plan),
            makeOrganization('never-paid', plan),
            makeOrganization('paused-payer', {...plan, pausedAt: inDays(-3)}),
            makeOrganization('paused-long-ago', {...plan, pausedAt: inDays(-45)}),
            makeOrganization('paused-trial', {trialStartedAt: inDays(-25), pausedAt: inDays(0), welcomeSentAt: inDays(-25)}),
            makeOrganization('fresh-trial', {trialStartedAt: inDays(-2), welcomeSentAt: inDays(-3)}),
            makeOrganization('ending-trial', {trialStartedAt: inDays(-25), welcomeSentAt: inDays(-25), requestedPlan: 'pro'}),
            makeOrganization('not-begun', {trialStartedAt: null, createdAt: inDays(-1)}),
            makeOrganization('ended', {trialStartedAt: inDays(-40), welcomeSentAt: inDays(-40), deletionRequestedAt: inDays(-1)}),
        ], [paid('paying', inDays(10)), paid('overdue', inDays(-1)), paid('paused-payer', inDays(10)), paid('paused-long-ago', inDays(-20))]);

        expect(countCustomers(customers, PERIOD, NOW)).toEqual({
            onPlan: 3, paying: 1, overdue: 1, activeTrials: 2, trialsEnding: 1, paused: 3, pausedInPeriod: 2, plansWaiting: 1, deletionsWaiting: 1, welcomesWaiting: 1,
        });
    });

    test('knows nobody as paying or overdue while the payments are not loaded', () => {
        expect(countCustomers(customersOf([makeOrganization('a', plan)]), PERIOD, NOW)).toMatchObject({onPlan: 1, paying: 0, overdue: 0});
    });

    test.each([[7, 1], [7.1, 0], [0.01, 1], [-0.01, 0]])('a trial with %s days to go counts as ending soon: %s', (left, count) => {
        // The trial lasts 30 days of the calendar, also when the clocks change in between.
        const trialStartedAt = dayjs(NOW.getTime() + left * 24 * 3_600_000).subtract(30, 'day').toISOString();

        expect(countCustomers(customersOf([makeOrganization('a', {trialStartedAt})]), PERIOD, NOW).trialsEnding).toBe(count);
    });
});

describe('payments received', () => {
    const payer = (entries: Payment[], id = 'retro') => ({id, organizationName: id, entries});

    test('a payment belongs to the day it came in, to the millisecond, and never to two periods', () => {
        const at = (time: number, id: string) => makePayment(id, {paidAt: new Date(time).toISOString(), amount: 1});
        const entries = [at(PERIOD.previousStart - 1, 'older'), at(PERIOD.previousStart, 'previous-first'), at(PERIOD.start - 1, 'previous-last'),
            at(PERIOD.start, 'first'), at(PERIOD.end - 1, 'last'), at(PERIOD.end, 'tomorrow')];

        expect(listReceivedPayments([payer(entries)], PERIOD.start, PERIOD.end).map(({id}) => id)).toEqual(['last', 'first']);
        expect(totalOf([payer(entries)])).toEqual({total: 2, previous: 2});
    });

    test('a year paid at once counts in full when it came in, and a deleted customer still counts', () => {
        const all = [payer([makePayment('year', {amount: 1499, months: 12, paidAt: inDays(-5)})]), payer([makePayment('month', {amount: 49, paidAt: inDays(-4)})], 'deleted')];

        expect(totalOf(all).total).toBe(1548);
        expect(listReceivedPayments(all, PERIOD.start, PERIOD.end)[0]).toMatchObject({id: 'month', organizationId: 'deleted', organizationName: 'deleted'});
    });

    test('one payment saved twice counts once, and one without a date in no period', () => {
        const twice = makePayment('same', {amount: 49, paidAt: inDays(-1)});

        expect(totalOf([payer([twice, {...twice, amount: 50}, makePayment('broken', {paidAt: ''})])])).toEqual({total: 50, previous: 0});
    });

    test('adds cents exactly, and large amounts too', () => {
        expect(sumPayments([{amount: 0.1}, {amount: 0.2}])).toBe(0.3);
        expect(sumPayments(Array.from({length: 1000}, () => ({amount: 1499.99})))).toBe(1499990);
        expect(sumPayments([{amount: Number.NaN}, {amount: 5}])).toBe(5);
        expect(sumPayments([])).toBe(0);
    });

    test.each([
        [{total: 1142, previous: 1000}, '+14.2% vs prior 30 days'],
        [{total: 500, previous: 1000}, '−50% vs prior 30 days'],
        [{total: 0, previous: 1000}, '−100% vs prior 30 days'],
        [{total: 20000, previous: 1}, '+1,999,900% vs prior 30 days'],
        [{total: 100, previous: 100}, 'Same as prior 30 days'],
        [{total: 0, previous: 0}, 'Same as prior 30 days'],
        [{total: 100, previous: 0}, '€0 in prior 30 days'],
    ])('%o reads "%s"', (totals, text) => {
        expect(describeChange(totals, '30 days')).toBe(text);
    });
});

describe('renewals', () => {
    test('are those whose paid time ends within 30 days, the next one first', () => {
        const ids = ['late', 'soon', 'today', 'over', 'far', 'paused', 'unpaid'];
        const customers = customersOf(ids.map((id) => makeOrganization(id, {...plan, pausedAt: id === 'paused' ? inDays(-1) : null})), [
            paid('late', inDays(29)), paid('soon', inDays(3)), paid('today', inDays(0, 20)), paid('over', inDays(0, 9)), paid('far', inDays(31)), paid('paused', inDays(5)),
        ]);

        expect(getRenewals(customers, NOW).map(({organization}) => organization.id)).toEqual(['today', 'soon', 'late']);
    });

    test('go by the end of the last paid period, not by the last payment in the list', () => {
        const payments = {id: 'a', organizationName: 'a', entries: [makePayment('new', {paidUntil: inDays(40)}), makePayment('old', {paidUntil: inDays(10)})]};

        expect(getRenewals(customersOf([makeOrganization('a', plan)], [payments]), NOW)).toEqual([]);
    });

    test.each([[inDays(0, 23), 0], [inDays(1, 0), 1], [inDays(1, 23), 1], [inDays(14), 14], [inDays(-2), 0]])('%s is %s days of the calendar away', (until, days) => {
        expect(countCalendarDays(until, NOW)).toBe(days);
    });
});

describe('buildActivity', () => {
    const organization = (createdAt: string, trialStartedAt: string | null = null) => ({createdAt, trialStartedAt});

    test('adds up day by day, and leaves out what was before', () => {
        const points = buildActivity([organization(inDays(-40)), organization(inDays(-6, 0), inDays(-5, 23)), organization(inDays(-5)), organization(inDays(0, 23))], makePeriod('7d', NOW));

        expect(points.map(({organizations}) => organizations)).toEqual([1, 2, 2, 2, 2, 2, 3]);
        expect(points.map(({trials}) => trials)).toEqual([0, 1, 1, 1, 1, 1, 1]);
        expect(points[0]!.day).toBe('2026-03-25');
    });

    test('a long period has a point a week, ends today and loses nobody', () => {
        const everyTenDays = Array.from({length: 36}, (_, index) => organization(inDays(-index * 10)));
        const points = buildActivity(everyTenDays, makePeriod('12m', NOW));

        expect(points.length).toBeLessThanOrEqual(53);
        expect(points.at(-1)).toEqual({day: '2026-03-31', organizations: 36, trials: 0});
    });

    test('a single day has a single point, also without anybody', () => {
        expect(buildActivity([], parsePeriod(new URLSearchParams('period=custom&from=2026-03-31&to=2026-03-31'), NOW))).toEqual([{day: '2026-03-31', organizations: 0, trials: 0}]);
    });
});

describe('countAttention', () => {
    const counts = countCustomers([], PERIOD, NOW);

    test('does not pass off what is not loaded as nothing', () => {
        expect(Object.values(countAttention({requests: undefined, counts: undefined, support: undefined, arePaymentsKnown: false})).every((count) => count === undefined)).toBe(true);
        expect(countAttention({requests: [], counts, support: undefined, arePaymentsKnown: false})).toMatchObject({registrations: 0, plans: 0, support: undefined, overdue: undefined});
    });

    test('adds up the topics of support', () => {
        expect(countAttention({requests: [makeRequest('r', 'Retro')], counts: {...counts, overdue: 2}, support: {problem: 1, question: 2, idea: 3}, arePaymentsKnown: true}))
            .toMatchObject({registrations: 1, support: 6, overdue: 2});
    });
});
