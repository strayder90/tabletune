import type {Page} from '@playwright/test';

import type {Admin} from './organization';
import {expect, submitLogin} from './restaurant';

export const DATABASE = /localhost:8080\//;

interface Question {
    from?: {collectionId: string}[];
    where?: unknown;
}

const equals = (field: string, value: string) => ({fieldFilter: {field: {fieldPath: field}, op: 'EQUAL', value: {stringValue: value}}});

/**
 * The Overview counts all customers of TableTune, and other tests add and delete theirs at the same time. So every question for a list
 * asks in addition for the records of this admin. Everything else is the real thing: the app, the database, its rules and its live answers.
 * The one summary of all payments is also one for each admin here: its name is changed on the way to the database and back.
 * `other` names another owner of records, such as the restaurant whose team writes a message.
 */
export async function narrowToOwn(page: Page, admin: Admin, other: Record<string, [field: string, value: string]> = {}): Promise<void> {
    const owners: Record<string, [string, string]> = {
        organizations: ['createdBy', admin.id], payments: ['seededBy', admin.id], registrationRequests: ['seededBy', admin.id], supportMessages: ['seededBy', admin.id], ...other,
    };
    const narrow = (question: Question | undefined) => {
        const owner = owners[question?.from?.[0]?.collectionId ?? ''];

        if (!question || !owner) return;
        question.where = {compositeFilter: {op: 'AND', filters: [...(question.where ? [question.where] : []), equals(...owner)]}};
    };

    await page.route(DATABASE, async (route) => {
        const body = route.request().postData();

        if (!body) return route.fallback();

        // Counts are asked one by one.
        if (route.request().url().includes(':runAggregationQuery')) {
            const asked = JSON.parse(body) as {structuredAggregationQuery: {structuredQuery: Question}};

            narrow(asked.structuredAggregationQuery.structuredQuery);

            return route.fallback({postData: JSON.stringify(asked)});
        }

        const url = route.request().url();
        const [shared, own] = ['/payments/~summary"', `/payments/~summary-${admin.id}"`];

        if (url.includes(':commit')) return route.fallback({postData: body.replaceAll(shared, own)});

        if (url.includes(':batchGet') && body.includes(shared)) {
            const response = await route.fetch({postData: body.replaceAll(shared, own)});

            return route.fulfill({response, body: (await response.text()).replaceAll(own, shared)});
        }

        // Whatever else is saved goes out untouched.
        if (!url.includes('/Listen/channel')) return route.fallback();
        // Lists travel together, several in one message.
        const form = new URLSearchParams(body);

        for (const [name, value] of [...form]) {
            if (!name.endsWith('___data__')) continue;
            const asked = JSON.parse(value) as {addTarget?: {query?: {structuredQuery?: Question}}};

            narrow(asked.addTarget?.query?.structuredQuery);
            form.set(name, JSON.stringify(asked));
        }

        return route.fallback({postData: form.toString()});
    });
}

export const kpi = (page: Page, label: string) => page.getByRole('group', {name: 'Key numbers'}).getByRole('button', {name: new RegExp(`^${label}`)});
export const section = (page: Page, name: string) => page.getByRole('region', {name});
export const attention = (page: Page, label: string) => section(page, 'Needs attention').getByRole('link', {name: new RegExp(`^${label}`)});
export const tab = (page: Page, name: string) => page.getByRole('group', {name: 'Overview, requests, customers or support'}).getByRole('button', {name: new RegExp(`^${name}`)});

/** Signs in and opens one of the other tabs, as somebody does who knows what they came for. */
export async function openAdministration(page: Page, admin: Admin, name: 'Requests' | 'Customers' | 'Support'): Promise<void> {
    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.waitForURL('**/administration/overview');
    await tab(page, name).click();
    await page.waitForURL(`**/administration/${name.toLowerCase()}`);
}

export async function openOverview(page: Page, admin: Admin, search = ''): Promise<void> {
    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.waitForURL('**/administration/overview');

    if (search) await page.goto(`/administration/overview${search}`);
    await expect(kpi(page, 'Active trials')).toBeEnabled();
}
