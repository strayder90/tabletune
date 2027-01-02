import type {Locator, Page} from '@playwright/test';

import type {Admin} from './organization';
import {attention, DATABASE, kpi, narrowToOwn, openOverview, section, tab} from './overview';
import {expect, signIn, signInMember, submitLogin, test} from './restaurant';

/** The app asks a second time before it gives up. */
const NOTICED = {timeout: 30_000};

const rows = (page: Page) => page.getByRole('row').filter({has: page.getByRole('cell')});
const box = async (locator: Locator) => (await locator.boundingBox())!;

/** Three renewals, two trials of which one ends soon, a pause, somebody who owes, and somebody who has not begun. */
async function addCustomers(admin: Admin): Promise<void> {
    await Promise.all([
        admin.addCustomer('Velvet Lounge', {plan: 'pro', createdIn: -210, trialStartedIn: -200, payments: [
            {paidIn: -2, paidUntil: 3, amount: 149.5}, {paidIn: -40, paidUntil: -2, amount: 100},
        ]}),
        admin.addCustomer('Maison Verde', {plan: 'enterprise', createdIn: -400, trialStartedIn: -400, payments: [{paidIn: -20, paidUntil: 9, amount: 1499, months: 12}]}),
        admin.addCustomer('North Pier Bar', {plan: 'basic', createdIn: -100, trialStartedIn: -98, payments: [{paidIn: -80, paidUntil: 20, amount: 49}]}),
        admin.addCustomer('Amber Yard', {plan: 'basic', createdIn: -100, trialStartedIn: -98, payments: [{paidIn: -75, paidUntil: -2, amount: 49}]}),
        admin.addCustomer('Retro Club', {createdIn: -27, trialStartedIn: -26}),
        admin.addCustomer('Pier Nine', {createdIn: -3, trialStartedIn: -2}),
        admin.addCustomer('Casa Nova', {createdIn: -1, isWelcomed: false}),
        admin.addCustomer('Harbour Bar', {createdIn: -50, trialStartedIn: -45}),
        admin.addCustomer('Blue Garden', {plan: 'basic', createdIn: -95, trialStartedIn: -94, pausedIn: -4}),
    ]);
}

/** How often this page asked for the payments of all customers, which costs one read for each of them. */
function countListedPayments(page: Page): () => number {
    let count = 0;

    page.on('request', (request) => {
        const asked = [...new URLSearchParams(request.url().includes('/Listen/channel') ? request.postData() ?? '' : '').values()];

        count += asked.filter((question) => question.includes('"collectionId":"payments"') && !question.includes('"limit"')).length;
    });

    return () => count;
}

test.beforeEach(async ({page, admin}) => narrowToOwn(page, admin));

test('the admin lands on the numbers of today, and every number opens exactly what it counts', async ({page, admin}) => {
    await addCustomers(admin);
    await openOverview(page, admin);

    await expect(tab(page, 'Overview')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', {name: 'Open navigation'})).toHaveCount(0);
    await expect(kpi(page, 'Paying customers')).toHaveAccessibleName('Paying customers: 3. of 4 on a plan now');
    await expect(kpi(page, 'Active trials')).toHaveAccessibleName('Active trials: 2. 1 ending within 7 days');
    await expect(kpi(page, 'Payments received')).toHaveAccessibleName('Payments received: €1,648.50. +1,548.5% vs prior 30 days');
    await expect(kpi(page, 'Paused accounts')).toHaveAccessibleName('Paused accounts: 1. 1 in the last 30 days');

    for (const [label, names] of [
        ['Paying customers', ['Maison Verde', 'North Pier Bar', 'Velvet Lounge']], ['Active trials', ['Pier Nine', 'Retro Club']], ['Paused accounts', ['Blue Garden']],
    ] as const) {
        await kpi(page, label).click();
        await expect(rows(page)).toHaveCount(names.length);

        for (const name of names) await expect(rows(page).filter({hasText: name})).toBeVisible();
        // The address holds the filter.
        await page.reload();
        await expect(rows(page)).toHaveCount(names.length);
        await page.goBack();
        await expect(kpi(page, label)).toBeEnabled();
    }

    await attention(page, 'Trials ending soon: 1').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('Retro Club');
    await page.getByRole('button', {name: 'Clear filters'}).click();
    await expect(page.getByText('Showing 1–9 of 9 customers')).toBeVisible();
});

test('a registration leaves the Overview once it is approved, and the new customer waits for the welcome email', async ({page, admin}) => {
    await openOverview(page, admin);
    await expect(section(page, 'Needs attention')).toContainText('You’re all caught up');
    await admin.requestAccount('Overview Bistro');
    await attention(page, 'New registrations: 1').click();
    await expect(page.getByRole('heading', {name: 'New organizations'})).toBeFocused();
    await page.getByRole('button', {name: 'Approve Overview Bistro'}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Approve', exact: true}).click();
    await page.getByRole('button', {name: 'Not now'}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await tab(page, 'Overview').click();

    await expect(attention(page, 'New registrations')).toHaveCount(0);
    await attention(page, 'Welcome emails pending: 1').click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText('Overview Bistro');
    await expect(rows(page)).toContainText('Starts with the first login');
});

test('a plan request, a pause and a return show up in the numbers as they happen', async ({page, admin}) => {
    const id = await admin.addCustomer('Retro Club', {trialStartedIn: -5});

    await openOverview(page, admin);
    await admin.choosePlan(id, 'pro');
    await attention(page, 'Plan requests: 1').click();
    await page.getByRole('button', {name: 'Activate Retro Club'}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Activate plan'}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await tab(page, 'Overview').click();
    await expect(attention(page, 'Plan requests')).toHaveCount(0);
    await expect(kpi(page, 'Active trials')).toHaveAccessibleName(/: 0\./);
    // On a plan, but nothing is paid yet.
    await expect(kpi(page, 'Paying customers')).toHaveAccessibleName('Paying customers: 0. of 1 on a plan now');

    for (const [action, paused] of [['Pause', 1], ['Turn on', 0]] as const) {
        await page.getByRole('combobox', {name: 'Search customers'}).fill('retro');
        await page.getByRole('option', {name: /Retro Club/}).click();
        const question = page.getByRole('dialog', {name: `${action} Retro Club?`});

        await page.getByRole('dialog', {name: /Retro Club/}).getByRole('button', {name: action}).click();
        await question.getByRole('button', {name: action}).click();
        await expect(question).toHaveCount(0);
        await page.getByRole('dialog', {name: /Retro Club/}).getByRole('button', {name: 'Close', exact: true}).click();
        await expect(page).toHaveURL(/\/administration\/overview$/);
        await expect(kpi(page, 'Paused accounts')).toHaveAccessibleName(new RegExp(`: ${paused}\\.`));
    }
    expect((await admin.records())['organizations']).toMatchObject([{status: 'active', plan: 'pro', pausedAt: null}]);
});

/** Until the first payment after the update there is no summary, and the app adds up all payments itself. */
for (const hasSummary of [false, true]) {
    test(`${hasSummary ? 'with' : 'without'} a summary a payment moves the renewals and the sum, and taking it back restores both`, async ({page, admin}) => {
        await addCustomers(admin);

        if (hasSummary) await admin.addPaymentSummary();
        const listed = countListedPayments(page);

        await openOverview(page, admin);
        const renewals = section(page, 'Upcoming renewals');

        await expect(rows(page)).toHaveText([/Velvet Lounge/, /Maison Verde/, /North Pier Bar/]);
        await expect(rows(page).first()).toContainText('3 days');
        await renewals.getByRole('link', {name: 'View all'}).click();
        await expect(page.getByText('Paid time ends within 30 days')).toBeVisible();
        await expect(rows(page)).toHaveText([/Velvet Lounge/, /Maison Verde/, /North Pier Bar/]);
        await page.goBack();

        await attention(page, 'Overdue payments: 1').click();
        await rows(page).getByRole('button', {name: 'Actions for Amber Yard'}).click();
        await page.getByRole('menuitem', {name: 'Mark as paid'}).click();
        const payment = page.getByRole('dialog', {name: 'Payment from Amber Yard'});

        await payment.getByRole('textbox', {name: 'Amount'}).fill('50.25');
        await payment.getByRole('button', {name: 'Mark as paid'}).click();
        await expect(payment).toHaveCount(0);
        await tab(page, 'Overview').click();
        await expect(attention(page, 'Overdue payments')).toHaveCount(0);
        await expect(kpi(page, 'Paying customers')).toHaveAccessibleName(/: 4\./);
        await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€1,698\.75\./);
        const saved = (await admin.records())['payments']!.find(({organizationName}) => organizationName === 'Amber Yard')!;

        expect((saved['entries'] as {amount: number}[]).map(({amount}) => amount)).toEqual([49, 50.25]);
        expect(saved).toMatchObject({firstName: 'Olga', lastName: 'Owner', email: `${String(saved['id'])}@tabletune.test`});

        // The app saved it together with the payment: a reload shows the same without reading each payment.
        await page.reload();
        await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€1,698\.75\./);
        expect(listed() === 0).toBe(hasSummary);

        // Every payment of the sum is listed, the latest first.
        await kpi(page, 'Payments received').click();
        const received = page.getByRole('dialog', {name: /Payments received/});

        await expect(received.getByRole('listitem')).toHaveText([/Amber Yard.*€50\.25/, /Velvet Lounge.*€149\.50/, /Maison Verde.*€1,499/]);
        await received.getByRole('button', {name: 'Close', exact: true}).click();

        await page.getByRole('combobox', {name: 'Search customers'}).fill('amber');
        await page.getByRole('option', {name: /Amber Yard/}).click();
        const details = page.getByRole('dialog', {name: /Amber Yard/});
        const question = page.getByRole('dialog', {name: 'Remove this payment?'});

        await details.getByRole('button', {name: /^Remove the payment/}).first().click();
        await question.getByRole('button', {name: 'Remove'}).click();
        await expect(question).toHaveCount(0);
        await details.getByRole('button', {name: 'Close', exact: true}).click();
        await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€1,648\.50\./);
        await expect(attention(page, 'Overdue payments: 1')).toBeVisible();
    });
}

test('a message of a team reaches the Overview, and leaves it once it is answered', async ({page, secondDevice: theirs, admin, restaurant}) => {
    await page.unroute(DATABASE);
    await narrowToOwn(page, admin, {supportMessages: ['organizationId', restaurant.organizationId]});
    const hostess = await restaurant.addMember({kind: 'hostess'});

    await openOverview(page, admin);
    await expect(attention(page, 'New support messages')).toHaveCount(0);
    await signInMember(theirs, hostess);
    await theirs.goto('/support/message');
    const form = theirs.getByRole('dialog', {name: 'Send a message'});

    await form.getByRole('radio', {name: 'Idea'}).check();
    await form.getByRole('textbox', {name: 'What is your idea?'}).fill('A sound for new guests');
    await form.getByRole('textbox', {name: 'How can we reach you?'}).fill('mia@example.com');
    await form.getByRole('button', {name: 'Send message'}).click();
    await expect(form).toBeHidden();

    await attention(page, 'New support messages: 1').click();
    await expect(page.getByText('Only new messages')).toBeVisible();
    await page.getByRole('row').filter({hasText: 'A sound for new guests'}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Mark as done'}).click();
    await expect(page.getByText('No new messages')).toBeVisible();
    await tab(page, 'Overview').click();
    await expect(attention(page, 'New support messages')).toHaveCount(0);
});

test('the period changes the payments and the chart, keeps the counts of today, and survives other tabs and a reload', async ({page, admin}) => {
    await addCustomers(admin);
    await openOverview(page, admin);
    const activity = section(page, 'Customer activity');
    const choose = async (name: string) => {
        await page.getByRole('button', {name: /^Period/}).click();
        await page.getByRole('menuitem', {name}).click();
    };

    for (const [name, received, organizations, trials] of [
        ['Last 7 days', '€149.50', 2, 1], ['Last 90 days', '€1,846.50', 4, 3], ['Last 12 months', '€1,846.50', 8, 7],
    ] as const) {
        await choose(name);
        await expect(activity).toContainText(`${name}: New organizations: ${organizations}, Trials started: ${trials}.`);
        expect(await kpi(page, 'Payments received').getAttribute('aria-label')).toContain(`: ${received}. `);
        await expect(kpi(page, 'Paying customers')).toHaveAccessibleName(/: 3\./);
        await expect(kpi(page, 'Active trials')).toHaveAccessibleName(/: 2\./);
    }

    await tab(page, 'Customers').click();
    await tab(page, 'Overview').click();
    await expect(page).toHaveURL(/period=12m$/);
    await page.reload();
    await expect(page.getByRole('button', {name: 'Period: Last 12 months'})).toBeVisible();

    await choose('Custom range…');
    const dialog = page.getByRole('dialog', {name: 'Custom range'});
    /** On the clock of the browser, which is that of this machine. */
    const day = (daysAgo: number) => {
        const date = new Date();

        date.setDate(date.getDate() - daysAgo);

        return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    };

    await dialog.getByLabel(/First day/).fill(day(20));
    await dialog.getByLabel(/Last day/).fill(day(30));
    await dialog.getByRole('button', {name: 'Show'}).click();
    await expect(dialog.getByText('The first day is after the last day')).toBeVisible();
    await dialog.getByLabel(/First day/).fill(day(45));
    await dialog.getByRole('button', {name: 'Show'}).click();
    await expect(dialog).toHaveCount(0);
    await expect(kpi(page, 'Payments received')).toHaveAccessibleName('Payments received: €100. €0 in prior 16 days');
});

test('without customers everything is zero and calm, and still works', async ({page, admin}) => {
    await openOverview(page, admin);
    await expect(kpi(page, 'Payments received')).toHaveAccessibleName('Payments received: €0. Same as prior 30 days');
    await expect(section(page, 'Needs attention')).toContainText('You’re all caught up');
    await expect(section(page, 'Upcoming renewals')).toContainText('No upcoming renewals');
    await expect(page.locator('body')).not.toContainText(/NaN|Invalid|undefined|Infinity/);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await kpi(page, 'Paused accounts').click();
    await expect(page.getByText('No customers yet')).toBeVisible();
});

test('payments that fail to load are not zero, the rest goes on, and a retry brings them back without a reload', async ({page, admin}) => {
    test.slow();
    await addCustomers(admin);
    let isBroken = true;

    await page.route(DATABASE, async (route) => {
        const body = route.request().postData();

        await route.fallback(isBroken && body ? {postData: body.replaceAll('%22collectionId%22%3A%22payments%22', '%22collectionId%22%3A%22forbidden%22')} : {});
    });
    await openOverview(page, admin);

    for (const label of ['Payments received', 'Paying customers']) await expect(kpi(page, label)).toHaveAccessibleName(`${label}: Not loaded. Try again`, NOTICED);
    await expect(section(page, 'Upcoming renewals').getByRole('alert')).toBeVisible();
    await expect(kpi(page, 'Active trials')).toHaveAccessibleName(/: 2\./);
    await expect(attention(page, 'Overdue payments')).toHaveCount(0);
    await expect(attention(page, 'Trials ending soon: 1')).toBeVisible();

    isBroken = false;
    await kpi(page, 'Payments received').click();
    await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€1,648\.50\./, NOTICED);
    await expect(rows(page)).toHaveCount(3);
});

test('after a lost connection the numbers stay, and catch up by themselves', async ({page, admin}) => {
    test.slow();
    const id = await admin.addCustomer('Retro Club', {trialStartedIn: -5});

    await openOverview(page, admin);
    await page.context().setOffline(true);
    await admin.choosePlan(id, 'pro');
    await expect(kpi(page, 'Active trials')).toHaveAccessibleName(/: 1\./);
    await page.context().setOffline(false);
    await expect(attention(page, 'Plan requests: 1')).toBeVisible({timeout: 60_000});
});

test('nobody else gets in, and nothing is left for the next one at this browser', async ({page, admin, restaurant}) => {
    await admin.addCustomer('Velvet Lounge', {plan: 'pro', payments: [{paidIn: -2, paidUntil: 3, amount: 149.5}]});
    const member = await restaurant.addMember({kind: 'manager'});
    const overview = page.getByText(/Velvet Lounge|Payments received|149\.50/);

    await openOverview(page, admin);
    await expect(overview.first()).toBeVisible();
    await page.getByRole('button', {name: /^Account of/}).click();
    await page.getByRole('button', {name: 'Log Out'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();

    await submitLogin(page, member.email, member.password);
    await page.waitForURL('**/dashboard');
    const asked: string[] = [];

    page.on('request', (request) => { asked.push(request.postData() ?? ''); });

    for (const path of ['/administration/overview', '/administration/overview/payments']) {
        await page.goto(path);
        await page.waitForURL('**/dashboard');
        await expect(overview).toHaveCount(0);
    }
    expect(asked.some((body) => /collectionId%22%3A%22(payments|registrationRequests)/.test(body))).toBe(false);
    expect(await page.evaluate(() => JSON.stringify({...localStorage}))).not.toContain('Velvet');
});

test('an owner is sent away as well', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/administration/overview');
    await page.waitForURL('**/dashboard');
    await expect(page.getByText('Payments received')).toHaveCount(0);
});

test('a second device of the admin follows every change without a reload', async ({page, secondDevice, admin}) => {
    test.slow();
    const id = await admin.addCustomer('Retro Club', {trialStartedIn: -5});

    await narrowToOwn(secondDevice, admin);
    await openOverview(page, admin);
    await openOverview(secondDevice, admin);

    await page.goto(`/administration/customers/${id}/details`);
    await page.getByRole('dialog', {name: /Retro Club/}).getByRole('button', {name: 'Pause'}).click();
    await page.getByRole('dialog', {name: 'Pause Retro Club?'}).getByRole('button', {name: 'Pause'}).click();
    await expect(kpi(secondDevice, 'Paused accounts')).toHaveAccessibleName(/: 1\./);
    await expect(kpi(secondDevice, 'Active trials')).toHaveAccessibleName(/: 0\./);

    await Promise.all([admin.requestAccount('Nova'), admin.choosePlan(id, 'basic'), admin.addSupportMessage('Is it open?'),
        admin.addCustomer('Velvet Lounge', {plan: 'pro', payments: [{paidIn: -1, paidUntil: 5, amount: 149}]})]);

    for (const line of ['New registrations: 1', 'Plan requests: 1', 'New support messages: 1']) await expect(attention(secondDevice, line)).toBeVisible();
    await expect(kpi(secondDevice, 'Payments received')).toHaveAccessibleName(/€149\./);
    await expect(secondDevice.getByRole('button', {name: 'Notifications, 3 open'})).toBeVisible();
});

test('looking around writes nothing', async ({page, admin}) => {
    await addCustomers(admin);
    await admin.requestAccount('Nova');
    await admin.addSupportMessage('Is it open?');
    const before = await admin.records();
    const writes: string[] = [];

    page.on('request', (request) => { if (/Write\/channel|:commit/.test(request.url())) writes.push(request.url()); });
    await openOverview(page, admin);
    await page.getByRole('button', {name: /^Period/}).click();
    await page.getByRole('menuitem', {name: 'Last 90 days'}).click();
    await section(page, 'Customer activity').locator('svg').last().hover();
    await page.getByRole('button', {name: /^Notifications/}).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await page.getByRole('combobox', {name: 'Search customers'}).fill('velvet');
    await page.getByRole('option', {name: /Velvet Lounge/}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Close', exact: true}).click();

    for (const name of ['Requests', 'Customers', 'Support', 'Overview']) await tab(page, name).click();
    await page.setViewportSize({width: 390, height: 844});
    await expect(kpi(page, 'Payments received')).toBeEnabled();

    expect(await admin.records()).toEqual(before);
    expect(writes).toEqual([]);
});

test('everything can be done with the keyboard, and the focus returns to where it was', async ({page, admin}) => {
    await addCustomers(admin);
    await openOverview(page, admin);
    // What the chart shows, in words.
    await expect(section(page, 'Customer activity')).toContainText('Last 30 days: New organizations: 3, Trials started: 2.');
    const bell = page.getByRole('button', {name: /^Notifications/});

    await bell.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(bell).toBeFocused();

    const review = page.getByRole('button', {name: 'Review Velvet Lounge'});

    await review.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', {name: /Velvet Lounge/})).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(review).toBeFocused();

    await kpi(page, 'Paused accounts').focus();
    await page.keyboard.press('Enter');
    await expect(rows(page)).toHaveCount(1);
    await tab(page, 'Overview').focus();
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(/\/administration\/overview$/);

    await page.getByRole('combobox', {name: 'Search customers'}).fill('maison');
    await expect(page.getByRole('option', {name: /Maison Verde/})).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', {name: /Maison Verde/})).toBeVisible();
});

test.describe('the layout', () => {
    const cards = ['Paying customers', 'Active trials', 'Payments received', 'Paused accounts'];
    const LONG = 'The Extraordinarily Long Name of a Restaurant and Cocktail Bar at the Harbour';

    for (const mode of ['dark', 'light']) {
        test(`${mode}: fits a phone, a tablet and a desktop, also while one turns into the other`, async ({page, admin}) => {
            test.slow();
            await page.addInitScript((name) => localStorage.setItem('tabletune.theme', name), mode);
            await addCustomers(admin);
            await admin.addCustomer(LONG, {plan: 'pro', payments: [{paidIn: -1, paidUntil: 1, amount: 1_234_567.89}]});
            await openOverview(page, admin, '?period=90d');
            await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€1,236,414\.39\./);
            let questions = 0;

            page.on('request', (request) => { if (request.postData()?.includes('addTarget')) questions += 1; });

            for (const [width, height, columns, isBeside] of [
                [1536, 1024, 4, true], [1366, 768, 4, true], [1180, 820, 2, true], [820, 1180, 2, true], [768, 1024, 2, true],
                [402, 874, 2, false], [375, 812, 2, false], [320, 568, 2, false], [874, 402, 2, true], [1536, 1024, 4, true],
            ] as const) {
                await page.setViewportSize({width, height});
                await expect(page.getByRole('table')).toHaveCount(width < 600 ? 0 : 1);
                const places = await Promise.all(cards.map((label) => box(kpi(page, label))));
                const [first, second, third] = [places[0]!, places[1]!, places[2]!];
                const lastInRow = places[columns - 1]!;

                expect(new Set(places.map(({y}) => Math.round(y))).size, `rows of cards at ${width}`).toBe(4 / columns);
                expect(second.x).toBeGreaterThan(first.x + first.width);
                expect(third.y).toBeGreaterThanOrEqual(first.y);

                const [waiting, chart, renewals] = await Promise.all([box(section(page, 'Needs attention')), box(section(page, 'Customer activity')), box(section(page, 'Upcoming renewals'))]);

                if (isBeside) {
                    const share = chart.width / (chart.width + waiting.width);

                    expect(Math.abs(chart.y - waiting.y)).toBeLessThan(2);
                    expect(Math.abs(chart.height - waiting.height)).toBeLessThan(2);
                    expect(chart.x).toBeLessThan(waiting.x);
                    expect(share).toBeGreaterThan(width >= 1200 ? 0.62 : 0.55);
                    expect(share).toBeLessThan(0.66);
                } else {
                    expect(chart.y).toBeGreaterThanOrEqual(waiting.y + waiting.height);
                    expect(Math.abs(chart.width - waiting.width)).toBeLessThan(2);
                }
                expect(renewals.y).toBeGreaterThanOrEqual(chart.y + chart.height);
                expect(Math.abs(renewals.width - (lastInRow.x + lastInRow.width - first.x))).toBeLessThan(2);
                expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `sideways scroll at ${width}`).toBe(true);
                // The chart follows the width of its card.
                await expect.poll(() => section(page, 'Customer activity').evaluate((card) => {
                    const widest = Math.max(...[...card.querySelectorAll('svg')].map((svg) => svg.getBoundingClientRect().width));

                    return widest > card.clientWidth * 0.8 && widest <= card.clientWidth;
                })).toBe(true);
                // No word and no amount is cut off.
                expect(await page.getByRole('group', {name: 'Key numbers'}).evaluate((group) => [...group.querySelectorAll('button, span')]
                    .filter((part) => part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== 'inline').map((part) => part.textContent)
                ), `cut off at ${width}`).toEqual([]);

                for (const name of ['Overview', 'Requests', 'Customers', 'Support']) {
                    await tab(page, name).scrollIntoViewIfNeeded();
                    await expect(tab(page, name)).toBeInViewport({ratio: 0.9});
                    expect((await box(tab(page, name))).height).toBeGreaterThanOrEqual(44);
                }
                await expect(page.getByRole('button', {name: 'Period: Last 90 days'})).toBeInViewport({ratio: 1});
            }
            await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€1,236,414\.39\./);
            // Another width asks the database for nothing.
            expect(questions).toBe(0);
        });
    }

    test.describe('with a finger', () => {
        test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

        test('a phone has search, period, tabs and Review within reach, and nothing stands in the way', async ({page, admin}) => {
            await addCustomers(admin);
            await openOverview(page, admin);
            await expect(page.getByRole('button', {name: 'Open navigation'})).toHaveCount(0);

            await page.getByRole('button', {name: 'Search customers'}).tap();
            await page.getByRole('combobox', {name: 'Search customers'}).fill('pier n');
            await page.getByRole('option', {name: /Pier Nine/}).tap();
            await expect(page.getByRole('dialog', {name: /Pier Nine/})).toBeVisible();
            await page.goBack();
            await expect(page.getByRole('dialog')).toHaveCount(0);

            // Opening a menu must not push the header off the screen.
            await page.getByRole('button', {name: /^Period/}).tap();
            await expect(page.getByRole('menuitem', {name: 'Last 30 days'})).toBeVisible();
            expect(await page.evaluate(() => [document.documentElement.scrollTop, document.documentElement.scrollHeight <= window.innerHeight])).toEqual([0, true]);
            await page.getByRole('menuitem', {name: 'Last 7 days'}).tap();
            await expect(kpi(page, 'Payments received')).toHaveAccessibleName(/€149\.50\./);

            const review = page.getByRole('button', {name: 'Review North Pier Bar'});

            await review.scrollIntoViewIfNeeded();
            const [button, bar] = await Promise.all([box(review), box(page.getByRole('button', {name: 'Menu', exact: true}))]);

            expect(button.height).toBeGreaterThanOrEqual(44);
            expect(button.y + button.height).toBeLessThanOrEqual(bar.y);
            await review.tap();
            await expect(page.getByRole('dialog', {name: /North Pier Bar/})).toBeVisible();
            await expect(page).toHaveURL(/overview\/customers\/.*\/details\?period=7d$/);
        });
    });
});
