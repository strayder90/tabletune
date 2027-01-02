import type {CustomerPayments, Payment, PaymentSummary} from '@/types/firestore';

/** In every time zone a day begins at a full quarter of an hour, so the sum of any days is exact wherever somebody looks at it. */
const QUARTER_MS = 15 * 60_000;

/** The end of the last period that is paid. */
export function getPaidUntil(payments: readonly Pick<Payment, 'paidUntil'>[]): string | null {
    return payments.map(({paidUntil}) => paidUntil).toSorted().at(-1) || null;
}

/** Whole cents, because 0.1 + 0.2 is not 0.3 in a computer. An amount that is no number counts as nothing. */
export function toCents(amount: number): number {
    return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

/** Changes `cents` in place, so that thousands of payments don't copy it thousands of times. */
function count(cents: Record<string, number>, payments: readonly Payment[], sign: 1 | -1): void {
    // A payment that was saved twice under one id counts once.
    for (const {paidAt, amount} of new Map(payments.map((payment) => [payment.id, payment])).values()) {
        const quarter = Math.floor(Date.parse(paidAt) / QUARTER_MS);

        if (Number.isNaN(quarter)) continue;
        const sum = (cents[quarter] ?? 0) + sign * toCents(amount);

        if (sum === 0) delete cents[quarter];
        else cents[quarter] = sum;
    }
}

export function summarizePayments(allPayments: readonly CustomerPayments[]): PaymentSummary {
    const centsByQuarter: Record<string, number> = {};

    for (const {entries} of allPayments) count(centsByQuarter, entries, 1);

    return {
        centsByQuarter,
        paidUntilByCustomer: Object.fromEntries(allPayments.flatMap(({id, entries}) => {
            const paidUntil = getPaidUntil(entries);

            return paidUntil ? [[id, paidUntil]] : [];
        })),
    };
}

/** The summary after the payments of one customer have changed. */
export function updateSummary(
    {paidUntilByCustomer, centsByQuarter}: PaymentSummary, customerId: string, before: readonly Payment[], after: readonly Payment[]
): PaymentSummary {
    const {[customerId]: _before, ...others} = paidUntilByCustomer;
    const paidUntil = getPaidUntil(after);
    const cents = {...centsByQuarter};

    count(cents, before, -1);
    count(cents, after, 1);

    return {centsByQuarter: cents, paidUntilByCustomer: paidUntil ? {...others, [customerId]: paidUntil} : others};
}

/** In euros. The end is the first moment that no longer counts. */
export function sumReceived({centsByQuarter}: PaymentSummary, start: number, end: number): number {
    return Object.entries(centsByQuarter).reduce((cents, [quarter, sum]) => {
        const time = Number(quarter) * QUARTER_MS;

        return time >= start && time < end ? cents + sum : cents;
    }, 0) / 100;
}
