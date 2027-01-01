import {describe, expect, test} from 'vitest';

import {daysAgo, makeOrganization, makePayment} from '@modules/administration/__tests__/fixtures';
import {describeChange} from '@modules/administration/utils/customerActions';
import {formatPlanPrice, getPlanRequests, toCustomers} from '@modules/administration/utils/customers';
import {formatSent} from '@modules/administration/utils/formatSent';
import {describePaymentStatus} from '@modules/administration/utils/payments';

describe('what the admin reads', () => {
    test.each([
        [{kind: 'extend', days: 1}, 'Retro got 1 day more.'],
        [{kind: 'extend', days: 7}, 'Retro got 7 days more.'],
        [{kind: 'declinePlan', period: null}, 'The plan request of Retro is declined.'],
        [{kind: 'removePayment', payment: makePayment('p')}, 'The payment of Retro is removed.'],
    ] as [Parameters<typeof describeChange>[1], string][])('after %o', (change, text) => {
        expect(describeChange('Retro', change)).toBe(text);
    });

    test('a message from today or yesterday has its time, and an older one its date', () => {
        const now = new Date(2030, 5, 15, 12);

        expect(formatSent(new Date(2030, 5, 15, 9, 5).toISOString(), now)).toBe('Today, 09:05');
        expect(formatSent(new Date(2030, 5, 14, 23, 59).toISOString(), now)).toBe('Yesterday, 23:59');
        expect(formatSent(new Date(2030, 5, 13, 23, 59).toISOString(), now)).toMatch(/2030/);
        expect(formatSent(null, now)).not.toContain('Yesterday');
    });

    test('a late payment says since when', () => {
        expect(describePaymentStatus('overdue', [makePayment('p', {paidUntil: daysAgo(2)})])).toMatch(/^since /);
    });

    test('a customer from before there was a choice pays by the month', () => {
        expect(formatPlanPrice('basic', null)).toBe(formatPlanPrice('basic', 'monthly'));
        expect(formatPlanPrice('basic', null)).toMatch(/ \/ month$/);
    });
});

test('customers and plan requests without a date do not break the order of the others', () => {
    const plan = {requestedPlan: 'pro'} as const;
    const customers = toCustomers([
        makeOrganization('undated', {...plan, createdAt: null as unknown as string}),
        makeOrganization('late', {...plan, createdAt: daysAgo(1), planRequestedAt: daysAgo(1)}),
        makeOrganization('early', {...plan, createdAt: daysAgo(9), planRequestedAt: daysAgo(5)}),
    ], [], []);

    expect(customers.map(({organization}) => organization.id)).toEqual(['late', 'early', 'undated']);
    expect(getPlanRequests(customers).map(({organization}) => organization.id)).toEqual(['undated', 'early', 'late']);
});
