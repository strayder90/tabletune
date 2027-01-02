import {describe, expect, test} from 'vitest';

import type {CustomerPayments, Payment} from '@/types/firestore';
import {getPaidUntil, summarizePayments, sumReceived, toCents, updateSummary} from '@/utils/paymentSummary';

const payment = (id: string, paidAt: string, amount: number, paidUntil = paidAt): Payment => ({id, plan: 'pro', amount, months: 1, paidAt, paidUntil, note: null});
const of = (id: string, ...entries: Payment[]): CustomerPayments => ({id, organizationName: id, entries});
const at = (text: string) => Date.parse(text);

const january = payment('january', '2026-01-10T09:14:59.999Z', 0.1, '2026-02-10T09:00:00.000Z');
const february = payment('february', '2026-02-10T09:15:00.000Z', 0.2, '2026-03-10T09:00:00.000Z');

describe('the summary of all payments', () => {
    test.each([
        // Half and quarter hours are where the days of India and of Nepal begin.
        ['UTC', '2026-03-01T00:00:00Z'], ['Belgrade', '2026-02-28T23:00:00Z'], ['Delhi', '2026-02-28T18:30:00Z'], ['Kathmandu', '2026-02-28T18:15:00Z'],
    ])('tells the days of %s apart to the millisecond', (_place, midnight) => {
        const border = at(midnight);
        const summary = summarizePayments([of('a', payment('before', new Date(border - 1).toISOString(), 5), payment('after', new Date(border).toISOString(), 7))]);

        expect(sumReceived(summary, 0, border)).toBe(5);
        expect(sumReceived(summary, border, Infinity)).toBe(7);
    });

    test('adds cents exactly, and leaves out what has no amount or no date', () => {
        const broken = [{...february, id: 'nothing', amount: Number.NaN}, {...february, id: 'never', paidAt: ''}];
        const summary = summarizePayments([of('a', january, february, ...broken), of('nobody')]);

        expect(sumReceived(summary, 0, Infinity)).toBe(0.3);
        expect(summary.paidUntilByCustomer).toEqual({a: february.paidUntil});
        expect(toCents(1499.99)).toBe(149_999);
    });

    test('after any change it is the same as counted anew', () => {
        const others = [of('b', payment('same quarter', '2026-01-10T09:01:00.000Z', 49))];
        const steps: Payment[][] = [[], [january], [january, february], [{...january, amount: 99}, february], [february], []];
        let summary = summarizePayments(others);

        for (const [index, after] of steps.slice(1).entries()) {
            const before = summary;
            const frozen = structuredClone(before);

            summary = updateSummary(before, 'a', steps[index]!, after);
            expect(summary).toEqual(summarizePayments([...others, of('a', ...after)]));
            expect(before).toEqual(frozen);
        }
    });

    test('the paid time ends with the last period, in whatever order it was written down', () => {
        expect(getPaidUntil([february, january])).toBe(february.paidUntil);
        expect(getPaidUntil([])).toBeNull();
    });
});
