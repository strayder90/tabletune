import dayjs from 'dayjs';

import type {Customer} from '@modules/administration/types';
import {byPaidUntil, isRenewingWithin, isTrialEnding, RENEWAL_DAYS, TRIAL_ENDING_DAYS} from '@modules/administration/utils/customerFilters';
import {needsWelcome} from '@modules/administration/utils/customers';
import type {OverviewPeriod} from '@modules/administration/utils/overviewPeriod';
import type {CustomerPayments, Organization, Payment, PaymentSummary, RegistrationRequest, SupportTopic} from '@/types/firestore';
import {sumReceived, toCents} from '@/utils/paymentSummary';

/** Everything about the customers of today. A period changes only what is said to have happened in it. */
export interface CustomerCounts {
    /** Not paused, and on a plan. */
    onPlan: number;
    /** Of those, whose paid time goes on. Only right when `paymentStatus` is known for everybody. */
    paying: number;
    overdue: number;
    activeTrials: number;
    trialsEnding: number;
    paused: number;
    /** Of those who are paused now. Nobody writes down earlier pauses. */
    pausedInPeriod: number;
    plansWaiting: number;
    deletionsWaiting: number;
    welcomesWaiting: number;
}

/** A missing or broken date belongs to no period. */
function isWithin(date: string | null | undefined, start: number, end: number): boolean {
    const time = Date.parse(date ?? '');

    return time >= start && time < end;
}

export function countCustomers(customers: readonly Customer[], {start, end}: Pick<OverviewPeriod, 'start' | 'end'>, now: Date): CustomerCounts {
    const counts: CustomerCounts = {
        onPlan: 0, paying: 0, overdue: 0, activeTrials: 0, trialsEnding: 0, paused: 0, pausedInPeriod: 0, plansWaiting: 0, deletionsWaiting: 0, welcomesWaiting: 0,
    };

    for (const customer of customers) {
        const {access, organization, paymentStatus} = customer;

        if (access === 'active') {
            counts.onPlan += 1;

            if (paymentStatus === 'paid') counts.paying += 1;

            if (paymentStatus === 'overdue') counts.overdue += 1;
        }

        // The free days begin with the first login.
        if (access === 'trial' && organization.trialStartedAt) counts.activeTrials += 1;

        if (isTrialEnding(customer, TRIAL_ENDING_DAYS, now)) counts.trialsEnding += 1;

        if (access === 'paused') {
            counts.paused += 1;

            if (isWithin(organization.pausedAt, start, end)) counts.pausedInPeriod += 1;
        }

        if (organization.requestedPlan) counts.plansWaiting += 1;

        if (organization.deletionRequestedAt) counts.deletionsWaiting += 1;

        if (needsWelcome(customer)) counts.welcomesWaiting += 1;
    }

    return counts;
}

interface ReceivedPayment extends Payment {
    organizationId: string;
    organizationName: string;
}

/** What came in, the latest first. A payment that was saved twice under one id counts once, as it does where it is saved. */
export function listReceivedPayments(allPayments: readonly CustomerPayments[], start: number, end: number): ReceivedPayment[] {
    return allPayments.flatMap(({id, organizationName, entries}) => [...new Map(entries.map((entry) => [entry.id, entry])).values()]
        .filter(({paidAt}) => isWithin(paidAt, start, end))
        .map((payment) => ({...payment, organizationId: id, organizationName})))
        .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
}

export function sumPayments(payments: readonly Pick<Payment, 'amount'>[]): number {
    return payments.reduce((cents, {amount}) => cents + toCents(amount), 0) / 100;
}

interface ReceivedTotals {
    total: number;
    previous: number;
}

export function totalReceived(summary: PaymentSummary, {start, end, previousStart}: OverviewPeriod): ReceivedTotals {
    return {total: sumReceived(summary, start, end), previous: sumReceived(summary, previousStart, start)};
}

/** Such as "+14.2% vs prior 30 days". Nothing can be divided by a period without payments, so that one is named instead. */
export function describeChange({total, previous}: ReceivedTotals, length: string): string {
    if (total === previous) return `Same as prior ${length}`;

    if (previous === 0) return `€0 in prior ${length}`;

    const percent = Math.round((total - previous) / previous * 1000) / 10;

    return `${percent < 0 ? '−' : '+'}${Math.abs(percent).toLocaleString('en-US')}% vs prior ${length}`;
}

/** Whose paid time ends next, as the list of customers shows it with the same filter. */
export function getRenewals(customers: readonly Customer[], now: Date): Customer[] {
    return customers.filter((customer) => isRenewingWithin(customer, RENEWAL_DAYS, now)).sort(byPaidUntil);
}

/** Counted in days of the calendar: what ends tonight ends today, and what ends tomorrow morning in 1 day. */
export function countCalendarDays(until: string, now: Date): number {
    return Math.max(0, dayjs(until).startOf('day').diff(dayjs(now).startOf('day'), 'day'));
}

export interface ActivityPoint {
    /** `YYYY-MM-DD` */
    day: string;
    /** How many there were from the start of the period to the end of this day. */
    organizations: number;
    trials: number;
}

/** Longer than this, a point for each day would be closer than a pixel on a phone. */
const MOST_DAILY_POINTS = 92;

/**
 * The organizations that came and the trials that began, added up day by day. What a customer was on an earlier day, paying or not, is
 * written down nowhere, so it can't be drawn. Nor can the organizations that were deleted since.
 */
export function buildActivity(organizations: readonly Pick<Organization, 'createdAt' | 'trialStartedAt'>[], {firstDay, lastDay, start, end}: OverviewPeriod): ActivityPoint[] {
    const inPeriod = (dates: (string | null)[]) => dates.flatMap((date) => date && isWithin(date, start, end) ? [Date.parse(date)] : []).sort((a, b) => a - b);
    const created = inPeriod(organizations.map(({createdAt}) => createdAt));
    const started = inPeriod(organizations.map(({trialStartedAt}) => trialStartedAt));
    const dayCount = dayjs(lastDay).diff(firstDay, 'day') + 1;
    const step = dayCount > MOST_DAILY_POINTS ? 7 : 1;
    const points: ActivityPoint[] = [];
    let organizationCount = 0;
    let trialCount = 0;

    // Counted back from the last day, so that the line always ends today.
    for (let day = (dayCount - 1) % step; day < dayCount; day += step) {
        const date = dayjs(firstDay).add(day, 'day');
        const dayEnd = date.add(1, 'day').valueOf();

        while (created[organizationCount] < dayEnd) organizationCount += 1;

        while (started[trialCount] < dayEnd) trialCount += 1;
        points.push({day: date.format('YYYY-MM-DD'), organizations: organizationCount, trials: trialCount});
    }

    return points;
}

export type AttentionKey = 'registrations' | 'plans' | 'deletions' | 'welcome' | 'trials' | 'support' | 'overdue';

/** `undefined` for what is not known, which is not the same as none. */
export type AttentionCounts = Record<AttentionKey, number | undefined>;

interface AttentionSources {
    requests: readonly RegistrationRequest[] | undefined;
    counts: CustomerCounts | undefined;
    support: Record<SupportTopic, number> | undefined;
    arePaymentsKnown: boolean;
}

export function countAttention({requests, counts, support, arePaymentsKnown}: AttentionSources): AttentionCounts {
    return {
        registrations: requests?.length,
        plans: counts?.plansWaiting,
        deletions: counts?.deletionsWaiting,
        welcome: counts?.welcomesWaiting,
        trials: counts?.trialsEnding,
        support: support && support.problem + support.question + support.idea,
        overdue: arePaymentsKnown ? counts?.overdue : undefined,
    };
}
