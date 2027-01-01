import type {Page} from '@playwright/test';

import {expect, signIn, test} from './restaurant';

async function choose(page: Page, filter: string, option: string): Promise<void> {
    await page.getByRole('combobox', {name: filter}).click();
    await page.getByRole('option', {name: option, exact: true}).click();
}

test('the report counts the event bookings of the team and follows its filters', async ({page, restaurant}) => {
    const hostess = await restaurant.addMember({kind: 'hostess', firstName: 'Hanna', lastName: 'Host'});
    const second = await restaurant.addTable('T2');
    const jazz = await restaurant.addEvent({name: 'Jazz night'});
    const opera = await restaurant.addEvent({name: 'Opera night', startsIn: 48});

    await restaurant.book('Eve Night', {eventId: jazz, takenBy: hostess.id});
    await restaurant.book('Fay Night', {eventId: jazz, takenBy: hostess.id, tableId: second});
    await restaurant.book('Gus Night', {eventId: opera, startsIn: 48});
    await signIn(page, restaurant);
    await page.goto('/analytics');
    const total = page.getByTestId('analytics-total-value');

    await expect(total).toHaveText('3');
    await expect(page.getByRole('row', {name: 'Hanna Host 2 66.7%'})).toBeVisible();
    await expect(page.getByRole('row', {name: 'Olga Owner 1 33.3%'})).toBeVisible();

    await choose(page, 'Event', 'Opera night');
    await expect(total).toHaveText('1');
    await expect(page.getByRole('row', {name: 'Hanna Host 0 0.0%'})).toBeVisible();

    await choose(page, 'Event', 'All Events');
    await choose(page, 'Date range', 'Last week');
    await expect(total).toHaveText('0');
});

for (const width of [390, 1400]) {
    test(`the report shows when guests are booked for and who walked in, at ${width}px`, async ({page, restaurant}) => {
        const jazz = await restaurant.addEvent({name: 'Jazz night'});

        await restaurant.book('Eve Night', {eventId: jazz});
        await restaurant.book('Fay Night', {eventId: jazz});
        await restaurant.book('Gus Street', {eventId: jazz, tag: 'Walk-in'});
        const {date, time} = (await restaurant.stored('reservations'))[0] as unknown as {date: string; time: string};
        const weekday = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {weekday: 'short', timeZone: 'UTC'});

        await signIn(page, restaurant);
        await page.setViewportSize({width, height: 900});
        await page.goto('/analytics');
        await expect(page.getByRole('img', {name: 'Booking types: Planned 2, Walk-in 1'})).toBeVisible();

        for (const [card, label] of [['analytics-hours-chart', `${time.slice(0, 2)}:00`], ['analytics-weekday-chart', weekday]] as const) {
            await page.getByTestId(card).scrollIntoViewIfNeeded();
            await page.getByTestId(card).locator('.MuiBarChart-element:not([height="0"])').hover();
            await expect(page.getByRole('tooltip')).toHaveText(new RegExp(`^${label}.*3$`));
            await page.mouse.move(0, 0);
        }
        // Side by side on a large screen, one below the other on a phone, and never wider than the screen.
        const [trend, hours] = await Promise.all(['analytics-trend-chart', 'analytics-hours-chart'].map((id) => page.getByTestId(id).boundingBox()));

        expect(trend!.y === hours!.y).toBe(width > 1200);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

        // A period without bookings counts from zero in whole numbers.
        if (width < 600) await page.getByTestId('analytics-filters-open').click();

        if (width < 600) await page.getByLabel('Date range').selectOption('Last week');
        else await choose(page, 'Date range', 'Last week');
        await expect(page.getByTestId('analytics-hours-chart')).toContainText('No chart data for the selected filters.');
        await expect(page.getByTestId('analytics-types-chart')).toContainText('No chart data for the selected filters.');
        await expect(page.getByTestId('analytics-trend-chart').getByText('5', {exact: true})).toBeAttached();
        await expect(page.getByText(/0\.0{3}/)).toHaveCount(0);
    });
}

test('a report over a year counts every event booking of the period, and no restaurant bookings', async ({page, restaurant}) => {
    const DAY = 24;
    const jazz = await restaurant.addEvent({name: 'Jazz night'});
    const old = await restaurant.addEvent({name: 'Old party', startsIn: -300 * DAY, status: 'completed'});

    await restaurant.book('Eve Night', {eventId: jazz});
    await restaurant.book('Fay Autumn', {eventId: old, createdIn: -100 * DAY, status: 'cancelled'});
    await restaurant.book('Gus Spring', {eventId: old, createdIn: -310 * DAY, status: 'completed'});
    await restaurant.book('Hal Before', {eventId: old, createdIn: -400 * DAY});
    await restaurant.book('Ida Dinner', {createdIn: -100 * DAY});
    await signIn(page, restaurant);
    await page.goto('/analytics');
    const total = page.getByTestId('analytics-total-value');

    await expect(total).toHaveText('1');
    await choose(page, 'Date range', 'Custom range');
    const year = page.getByRole('group', {name: 'Start date'}).getByRole('spinbutton', {name: 'Year'});

    // One year back, then two.
    await year.press('ArrowDown');
    await expect(total).toHaveText('3');
    await year.press('ArrowDown');
    await expect(total).toHaveText('4');
    await choose(page, 'Event', 'Jazz night');
    await expect(total).toHaveText('1');
});
