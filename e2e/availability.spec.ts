import type {Page} from '@playwright/test';

import {expect, floorPlan, openTheTable, signIn, signInMember, test} from './restaurant';

declare global {
    interface Window {
        answers: string;
    }
}

const DATABASE = /localhost:8080\//;
const PARTY = {name: 'Jazz night', startsIn: -1};
/** The app asks a second time before it gives up. */
const NOTICED = {timeout: 30_000};

/**
 * Makes every question for these documents fail, while the database answers all others. The questions of a page travel together,
 * so this changes the name of the collection in the question, for lists and for single documents: to one that cannot exist, or to one that no rule allows.
 */
async function failFor(page: Page, collection: string, other: '__broken__' | 'forbidden' = '__broken__'): Promise<() => Promise<void>> {
    await page.route(DATABASE, async (route) => {
        const body = route.request().postData();

        await route.continue(body ? {
            postData: body.replaceAll(`%22collectionId%22%3A%22${collection}%22`, `%22collectionId%22%3A%22${other}%22`)
                .replaceAll(`%2Fdocuments%2F${collection}%2F`, `%2Fdocuments%2F${other}%2F`),
        } : {});
    });

    return () => page.unroute(DATABASE);
}

const preview = (page: Page) => page.getByLabel(/^Floor preview/);

test('the dashboard shows no floor while nobody knows about tonight\'s event, and the right one after a retry', async ({page, restaurant}) => {
    test.slow();
    const eventId = await restaurant.addEvent(PARTY);

    await restaurant.book('Eve Guest', {eventId, startsIn: -1, status: 'checked_in'});
    await signIn(page, restaurant);
    const answerAgain = await failFor(page, 'events');
    let questions = 0;
    const asked = () => questions;

    page.on('request', (request) => { if (request.postData()?.includes('%22events%22')) questions++; });
    await page.goto('/dashboard');
    await expect(page.getByText(/nobody can say which tables are free/)).toBeVisible(NOTICED);
    await expect(preview(page)).toHaveCount(0);
    // What does not depend on the event is still there.
    await expect(page.getByText('Expected Guests')).toBeVisible();
    // It waits for somebody to press the button, or for half a minute, and does not ask again and again.
    const askedBefore = asked();

    await page.waitForTimeout(5_000);
    expect(asked() - askedBefore).toBeLessThan(4);

    await page.getByRole('button', {name: 'Retry'}).click();
    await expect(page.getByText(/nobody can say which tables are free/)).toBeVisible(NOTICED);
    await expect(preview(page)).toHaveCount(0);

    await answerAgain();
    await page.getByRole('button', {name: 'Retry'}).click();
    await expect(page.getByText('Jazz night').first()).toBeVisible(NOTICED);
    await expect(preview(page)).toBeVisible();
    await expect(page.getByTestId('dashboard-live-status')).toContainText('1 / 1');
});

for (const [name, path, sight] of [
    ['schedule', '/operations/schedule', (page: Page) => page.getByRole('button', {name: 'Add Reservation'}).first()],
    ['list of reservations', '/operations/reservations', (page: Page) => page.getByRole('button', {name: 'Add Reservation'}).first()],
    ['floor of the restaurant', '/operations/reservations/floor', floorPlan],
] as const) {
    test(`the ${name} says that something is missing without tonight's event, and recovers`, async ({page, restaurant}) => {
        await restaurant.addEvent(PARTY);
        await signIn(page, restaurant);
        const answerAgain = await failFor(page, 'events');

        await page.goto(path);
        await expect(page.getByRole('button', {name: 'Retry'})).toBeVisible(NOTICED);
        await expect(floorPlan(page)).toHaveCount(0);
        await answerAgain();
        await page.getByRole('button', {name: 'Retry'}).click();
        await expect(sight(page)).toBeVisible(NOTICED);
        await expect(page.getByRole('button', {name: 'Retry'})).toHaveCount(0);
    });
}

test('somebody whose access to the events was taken away sees no floor either', async ({page, restaurant}) => {
    await restaurant.addEvent(PARTY);
    await signIn(page, restaurant);
    await failFor(page, 'events', 'forbidden');
    await page.goto('/dashboard');
    await expect(page.getByRole('alert').filter({hasText: 'The floor is not up to date'})).toContainText('Your current permissions don’t allow this', NOTICED);
    // The page says it, so no window covers what still works.
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await expect(preview(page)).toHaveCount(0);
});

test('the overview of the day counts a VIP table as soon as it is booked', async ({page, restaurant}) => {
    const vipTable = await restaurant.addTable('VIP 1', {shape: 'vip_booth'});
    const card = page.getByTestId('restaurant-dashboard').locator('.MuiPaper-root').filter({hasText: 'VIP Tables'});

    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/dashboard');
    await expect(page.getByText('1 physically seated')).toBeVisible();
    await expect(card).toHaveText('VIP Tables0Premium tables');
    await expect(page.getByText('Venue Status')).toHaveCount(0);

    await restaurant.book('Eve Guest', {tableId: vipTable});
    await expect(card).toHaveText('VIP Tables1Premium tables');
});

test('an open dashboard follows an event that is announced and called off again', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/dashboard');
    await expect(page.getByText('1 physically seated')).toBeVisible();
    await expect(preview(page)).toBeVisible();

    const eventId = await restaurant.addEvent(PARTY);

    await expect(page.getByText('Jazz night').first()).toBeVisible();
    await restaurant.cancelEvent(eventId);
    await expect(page.getByText('1 physically seated')).toBeVisible();
    await expect(preview(page)).toBeVisible();
});

test('the floor of an event and the list of its tables show nothing as free while the bookings are missing', async ({page, restaurant}) => {
    test.slow();
    const eventId = await restaurant.addEvent(PARTY);

    await restaurant.book('Eve Guest', {eventId, startsIn: -1});
    await signIn(page, restaurant);

    for (const path of [`/operations/events/${eventId}/floors/${restaurant.floorId}`, `/operations/tables/events/${eventId}/manage`]) {
        const answerAgain = await failFor(page, 'reservations');

        await page.goto(path);
        await expect(page.getByText(/Unable to say which tables are free/)).toBeVisible(NOTICED);
        await expect(floorPlan(page)).toHaveCount(0);
        await expect(page.getByTestId('table-count-available')).toHaveCount(0);

        await answerAgain();
        await page.getByRole('button', {name: 'Retry'}).click();
        await expect(page.getByText(/Unable to say which tables are free/)).toHaveCount(0, NOTICED);

        if (path.endsWith('/manage')) {
            await expect(page.getByTestId('table-count-reserved')).toContainText('1');
        } else {
            await openTheTable(page);
            await expect(page.getByRole('dialog')).toContainText('Eve Guest');
        }
    }
});

test('the floor of an event shows the day-to-day guests of its own venue, whichever venue is chosen, and nothing while that venue is unknown', async ({page, secondDevice, restaurant}) => {
    test.slow();
    const eventId = await restaurant.addEvent({...PARTY, startsIn: -1});
    const floor = `/operations/events/${eventId}/floors/${restaurant.floorId}`;

    await restaurant.addVenue('Terrace', {dayToDayBusiness: false});
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signIn(page, restaurant, 'Terrace');
    await page.goto(floor);
    await openTheTable(page);
    await expect(page.getByRole('dialog')).toContainText('Ada Guest');

    // A team member gets as far as this page even when their venues cannot be read.
    await signInMember(secondDevice, await restaurant.addMember({kind: 'manager'}));
    const answerAgain = await failFor(secondDevice, 'venues');

    await secondDevice.goto(floor);
    await expect(secondDevice.getByText(/Unable to say which tables are free/)).toBeVisible(NOTICED);
    await expect(floorPlan(secondDevice)).toHaveCount(0);
    await answerAgain();
    await secondDevice.getByRole('button', {name: 'Retry'}).click();
    await openTheTable(secondDevice);
    await expect(secondDevice.getByRole('dialog')).toContainText('Ada Guest');
});

test('a link to an event of somebody else, or to nothing at all, still opens the list of reservations', async ({page, restaurant, competitor}) => {
    const theirs = await competitor.addEvent({name: 'Secret night'});

    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);

    for (const id of [theirs, 'a/b']) {
        await page.goto(`/operations/reservations?eventId=${encodeURIComponent(id)}`);
        await expect(page.getByRole('row', {name: /Ada Guest/})).toBeVisible();
        await expect(page).not.toHaveURL(/eventId/);
        await expect(page.getByText('You don’t have access')).toHaveCount(0);
        await expect(page.getByText('Secret night')).toHaveCount(0);
    }
});

test('years of old events never reach the pages of today, and a link still opens the guests of an old one', async ({page, restaurant}) => {
    const oldId = await restaurant.addEvent({name: 'Opening night', startsIn: -400 * 24});

    await restaurant.book('Olga Early', {eventId: oldId, startsIn: -400 * 24, status: 'completed', tableId: null});
    await Promise.all(Array.from({length: 60}, (_, week) => restaurant.addEvent({name: `Old night ${week}`, startsIn: -(week + 1) * 7 * 24})));
    await restaurant.addEvent({name: 'Next night', startsIn: 72});
    // What the database sends, as it arrives: the answer to a question that stays open never ends.
    await page.addInitScript(() => {
        const ask = window.fetch;

        window.answers = '';
        window.fetch = async (...request) => {
            const response = await ask(...request);
            const reader = response.clone().body?.pipeThrough(new TextDecoderStream()).getReader();
            const readOn = async (): Promise<void> => {
                const part = await reader?.read();

                if (!part || part.done) return;
                window.answers += part.value;

                return readOn();
            };

            readOn().catch(() => undefined);

            return response;
        };
    });
    await signIn(page, restaurant);

    for (const [path, sight] of [['/dashboard', preview(page)], ['/operations/reservations', page.getByRole('button', {name: 'Add Reservation'}).first()]] as const) {
        await page.goto(path);
        await expect(sight).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.answers)).toContain('Next night');
        expect(await page.evaluate(() => window.answers)).not.toContain('Old night');
    }

    await page.goto(`/operations/reservations?eventId=${oldId}`);
    await page.getByRole('button', {name: /Total$/}).click();
    await expect(page.getByText('Olga Early').first()).toBeVisible();
});
