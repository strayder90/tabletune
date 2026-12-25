import type {Page} from '@playwright/test';

import {expect, openTheTable, signIn, test, type Restaurant} from './restaurant';

/** Opens the booking form of the table by clicking it on the floor, and fills in a new guest. */
async function startBooking(page: Page, firstName: string): Promise<void> {
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const form = page.getByRole('dialog');

    await form.getByRole('textbox', {name: 'First Name'}).fill(firstName);
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Guest');
}

const save = (page: Page) => page.getByRole('dialog').getByRole('button', {name: 'Create'}).click();
const bookings = async ({stored}: Restaurant) => (await stored('reservations')).map(({status, tableId}) => ({status, tableId}));

test('a table booked on the floor shows up in the list of reservations', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await startBooking(page, 'Ada');
    await save(page);
    await expect(page.getByText('Reservation created.')).toBeVisible();
    expect(await bookings(restaurant)).toEqual([{status: expect.any(String), tableId: restaurant.tableId}]);

    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByRole('row', {name: /Ada Guest.*Olga Owner.*Pending/})).toHaveCount(1);
});

test('two hosts cannot give the same table away at the same time', async ({page, browser, restaurant}) => {
    const other = await (await browser.newContext()).newPage();

    // Both forms are open before either is saved, so neither host can know about the other.
    await signIn(page, restaurant);
    await signIn(other, restaurant);
    await startBooking(page, 'Ada');
    await startBooking(other, 'Bob');

    await save(page);
    await expect(page.getByText('Reservation created.')).toBeVisible();
    await save(other);
    await expect(other.getByRole('alert')).toContainText('already reserved');
    expect(await bookings(restaurant)).toHaveLength(1);
});

test('a guest who arrives is checked in on the floor and keeps the table', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await expect(page.getByRole('dialog')).toContainText('Ada Guest');
    await page.getByRole('dialog').getByRole('button', {name: 'Check'}).click();
    await expect(page.getByText('Reservation checked in.')).toBeVisible();
    expect(await bookings(restaurant)).toEqual([{status: 'checked_in', tableId: restaurant.tableId}]);

    // The table now opens its guest instead of an empty booking form, also after a reload.
    await page.reload();
    await openTheTable(page);
    await expect(page.getByRole('dialog')).toContainText('Ada Guest');
    await expect(page.getByRole('dialog').getByRole('button', {name: 'Create'})).toBeHidden();
});
