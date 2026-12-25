import {expect, fillInGuest, openTheTable, signInMember, test} from './restaurant';

test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

test('a hostess books and checks in a guest with the bar at the bottom of a phone', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.getByRole('button', {name: 'Open Floor Map'}).click();
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Ada');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();

    await page.getByRole('button', {name: 'Reservations', exact: true}).click();
    const card = page.getByTestId('reservation-card');

    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Ada Guest');
    await card.click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Check', exact: true}).click();
    await page.getByRole('dialog').getByRole('button', {name: /Check/}).last().click();
    await expect.poll(async () => (await restaurant.stored('reservations')).map(({status}) => status)).toEqual(['checked_in']);
});

test('no page has to be scrolled sideways on the narrowest phone', async ({page, restaurant}) => {
    await restaurant.addEvent({name: 'A very long name of an event with many guests'});
    await restaurant.book('Maximiliana Featherstonehaugh-Cholmondeley');
    await page.setViewportSize({width: 320, height: 640});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));

    for (const [path, heading] of [
        ['/dashboard', 'Overview'], ['/operations/reservations', 'Reservations'], ['/operations/events', 'Events'], ['/operations/schedule', 'Scheduler'],
        ['/operations/tables', 'Tables'], ['/admin/staff', 'Users'], ['/admin/roles', 'Roles & Permissions'], ['/floor-maps', 'Floor Maps'],
        ['/venues', 'Venues'], ['/analytics', 'Analytics & Reports'], ['/admin/settings/account', 'Account'],
    ] as const) {
        await page.goto(path);
        await expect(page.getByRole('heading', {name: heading, exact: true}), path).toBeVisible();
        await expect(page.getByRole('progressbar'), path).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    }
});
