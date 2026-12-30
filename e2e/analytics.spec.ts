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
