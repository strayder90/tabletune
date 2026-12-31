import type {Page} from '@playwright/test';

import {VENUE} from './organization';
import {arriveAtWork, chooseVenue, expect, openMenu, signIn, submitLogin, test} from './restaurant';

const DATABASE = /localhost:8080\//;
const PHONE = {width: 390, height: 844};
/** Firestore only notices after a while that it is offline, and the app tries a second time. */
const NOTICED = {timeout: 45_000};
/** The page opens with the guests who are still to come. This one counts everybody. */
const oneBooking = (page: Page) => page.getByRole('button', {name: '1 Total'});
const bar = (page: Page, name: string) => page.locator('.MuiBottomNavigation-root').getByRole('button', {name, exact: true});

/** Holds back every question for bookings, as if they were a very large answer on a slow line, until the returned function is called. */
async function holdBookings(page: Page): Promise<{release: () => void; asked: () => string[]}> {
    let release!: () => void;
    const released = new Promise<void>((resolve) => { release = resolve; });
    const asked: string[] = [];

    await page.route(DATABASE, async (route) => {
        const body = decodeURIComponent(route.request().postData() ?? '');

        if (body.includes('"collectionId":"reservations"')) {
            asked.push(...body.split('"addTarget"').filter((part) => part.includes('"collectionId":"reservations"')).map((part) => part.replace(/"targetId":\d+/, '')));
            await released;
        }
        await route.continue();
    });

    return {release, asked: () => asked};
}

test.describe('on a phone', () => {
    test.use({viewport: PHONE, hasTouch: true, isMobile: true});

    test('whoever taps on before the bookings are there finds all of them on the page they end up on, and nothing is asked twice', async ({page, restaurant}) => {
        await restaurant.book('Ada Guest', {status: 'checked_in'});
        const member = await restaurant.addMember({kind: 'manager'});

        await page.goto('/');
        await submitLogin(page, member.email, member.password);
        await arriveAtWork(page);
        const bookings = await holdBookings(page);

        await page.goto('/dashboard');
        await bar(page, 'Reservations').click();
        await expect(page.getByRole('progressbar')).toBeVisible();
        await bar(page, 'Overview').click();
        await bar(page, 'Menu').click();
        await page.getByRole('button', {name: 'Close menu'}).click();
        await page.goBack();
        await expect(page).toHaveURL(/\/operations\/reservations/);
        // Until the answer is there, an empty list would be a lie.
        await expect(page.getByText(/No reservations/)).toHaveCount(0);
        await expect(page.getByRole('progressbar')).toBeVisible();

        bookings.release();
        await expect(oneBooking(page)).toBeVisible();
        await expect(page.getByRole('progressbar')).toHaveCount(0);
        await bar(page, 'Overview').click();
        await expect(page.getByText('1 physically seated')).toBeVisible();
        expect(bookings.asked().length).toBe(new Set(bookings.asked()).size);
    });

    test('a first visit over slow 4G gets there while somebody opens the menu, and the default roles follow', async ({page, restaurant}) => {
        test.slow();
        await restaurant.book('Ada Guest', {status: 'checked_in'});
        await page.goto('/');
        await submitLogin(page, restaurant.email, restaurant.password);
        await page.locator('.MuiPaper-root, .MuiCard-root').filter({has: page.getByRole('heading', {name: VENUE, exact: true})}).getByRole('button', {name: 'Choose Venue'}).last().click();
        await arriveAtWork(page);
        const network = await page.context().newCDPSession(page);

        await network.send('Network.enable');
        await network.send('Network.clearBrowserCache');
        await network.send('Network.emulateNetworkConditions', {offline: false, latency: 150, downloadThroughput: 204_800, uploadThroughput: 96_000});
        await page.goto('/dashboard', {waitUntil: 'commit'});
        await bar(page, 'Menu').click();
        await page.getByRole('button', {name: 'Close menu'}).click();
        await expect(page.getByText('1 physically seated')).toBeVisible(NOTICED);
        await expect(page.getByLabel(/^Floor preview/)).toBeVisible(NOTICED);
        await expect.poll(async () => (await restaurant.stored('roles')).map(({kind}) => String(kind)).sort(), NOTICED).toEqual(['hostess', 'manager', 'staff']);
    });
});

test('the code of other pages leaves a slow connection to the bookings, and comes once they are there', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signIn(page, restaurant);
    const bookings = await holdBookings(page);
    const otherPages: string[] = [];

    page.on('request', (request) => { if (request.url().includes('/StaffPage')) otherPages.push(request.url()); });
    await page.goto('/dashboard');
    // By the clock alone, the other pages used to come two seconds after the login was confirmed.
    await page.waitForFunction(() => performance.now() > 8_000);
    await expect(page.getByRole('progressbar')).toBeVisible();
    expect(otherPages).toEqual([]);

    bookings.release();
    await expect(page.getByText('1 physically seated')).toBeVisible();
    await expect.poll(() => otherPages.length, {timeout: 20_000}).toBeGreaterThan(0);
});

test('another venue chosen while the bookings of the first one load shows only its own', async ({page, restaurant}) => {
    const terrace = await restaurant.addVenue('Terrace');

    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signIn(page, restaurant);
    const bookings = await holdBookings(page);

    await page.goto('/dashboard');
    await expect(page.getByRole('progressbar')).toBeVisible();
    await page.goto('/venues');
    await page.getByRole('cell', {name: 'Terrace'}).click();
    await arriveAtWork(page, terrace.venueId);
    bookings.release();
    await expect(page.getByText('0 physically seated')).toBeVisible();
    await expect(page.getByText('1 physically seated')).toHaveCount(0);
});

test('whoever logs out while the page loads leaves nothing behind for the next person', async ({page, restaurant, competitor}) => {
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signIn(page, restaurant);
    const bookings = await holdBookings(page);

    await page.goto('/dashboard');
    await expect(page.getByRole('progressbar')).toBeVisible();
    await openMenu(page);
    await page.getByRole('button', {name: /log ?out/i}).last().click();
    await expect(page.getByRole('textbox', {name: 'Email Address'})).toBeVisible();
    bookings.release();
    await submitLogin(page, competitor.email, competitor.password);
    await chooseVenue(page);
    await expect(page.getByText('0 physically seated')).toBeVisible();
    await page.goto('/operations/reservations');
    await expect(page.getByRole('button', {name: 'Add Reservation'}).first()).toBeVisible();
    await expect(page.getByText('Ada Guest')).toHaveCount(0);
});

for (const [name, path, sight] of [
    ['dashboard', '/dashboard', (page: Page) => page.getByText('1 physically seated')],
    ['list of reservations', '/operations/reservations?mode=restaurant', oneBooking],
] as const) {
    test(`the ${name} opened without a connection never loads forever, and works again without a reload`, async ({page, restaurant}) => {
        test.slow();
        await restaurant.book('Ada Guest', {status: 'checked_in'});
        await signIn(page, restaurant);
        await page.route(DATABASE, (route) => route.abort());
        await page.goto(path);
        const retry = page.getByRole('button', {name: /retry|try again/i}).first();

        await expect(retry).toBeVisible({timeout: 90_000});
        await expect(page.getByRole('progressbar')).toHaveCount(0);
        await expect(page.getByLabel(/^Floor preview/)).toHaveCount(0);
        await page.unroute(DATABASE);

        await expect(async () => {
            if (await retry.isVisible()) await retry.click();
            await expect(sight(page)).toBeVisible({timeout: 5_000});
        }).toPass(NOTICED);
    });
}
