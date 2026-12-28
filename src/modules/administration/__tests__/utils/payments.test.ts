import {describe, expect, test} from 'vitest';

import {daysAgo, makeOrganization, makePayment} from '@modules/administration/__tests__/fixtures';
import {formatPayment, getCurrentPeriod, getNextPaidUntil, getPaymentStatus} from '@modules/administration/utils/payments';

const onPlan = makeOrganization('Retro', {status: 'active', plan: 'basic'});
const onTrial = makeOrganization('Retro');
const old = makePayment('old', {paidUntil: daysAgo(10)});
const current = makePayment('current', {paidUntil: daysAgo(-20)});

describe('getPaymentStatus', () => {
    test.each([
        ['a plan without a payment', onPlan, [], 'pending'],
        ['a trial, which costs nothing', onTrial, [], null],
        ['a period that goes on', onPlan, [current, old], 'paid'],
        ['a period that is over', onPlan, [old], 'overdue'],
        // "Pending" would be a wrong accusation while the payments are not read.
        ['payments that are not known', onPlan, undefined, null],
    ])('%s', (_case, organization, payments, status) => {
        expect(getPaymentStatus({organization, payments}, new Date())).toBe(status);
    });
});

describe('getCurrentPeriod', () => {
    const yearly = makePayment('yearly', {months: 12, paidAt: daysAgo(30)});
    const monthly = makePayment('monthly', {months: 1, paidAt: daysAgo(400)});

    test('is the stored one, and monthly for customers from before there was a choice', () => {
        expect(getCurrentPeriod({organization: {...onPlan, billingPeriod: 'annual'}, payments: [monthly]})).toBe('annual');
        expect(getCurrentPeriod({organization: onPlan, payments: [yearly]})).toBe('monthly');
    });

    // A declined request must not leave its period on the plan they have.
    test('is the one of the last payment while a request waits', () => {
        const waiting = {...onPlan, requestedPlan: 'pro' as const, billingPeriod: 'monthly' as const};

        expect(getCurrentPeriod({organization: waiting, payments: [monthly, yearly]})).toBe('annual');
        expect(getCurrentPeriod({organization: {...waiting, billingPeriod: 'annual'}, payments: []})).toBe('monthly');
    });
});

describe('getNextPaidUntil', () => {
    const payments = [makePayment('one', {paidUntil: '2026-03-10T12:00:00.000Z'}), makePayment('two', {paidUntil: '2026-02-10T12:00:00.000Z'})];

    test.each([
        ['an early payment loses no day', payments, '2026-03-01T12:00:00.000Z', 1, '2026-04-10'],
        ['after a gap it begins with the payment', payments, '2026-05-20T12:00:00.000Z', 1, '2026-06-20'],
        ['the first payment of a year', [], '2026-01-15T12:00:00.000Z', 12, '2027-01-15'],
    ])('%s', (_case, earlier, paidAt, months, end) => {
        expect(getNextPaidUntil(earlier, paidAt, months).slice(0, 10)).toBe(end);
    });
});

test('formatPayment shows cents only when there are any', () => {
    expect([{amount: 139, months: 1}, {amount: 49.5, months: 12}].map(formatPayment)).toEqual(['€139 · 1 month', '€49.50 · 12 months']);
});
