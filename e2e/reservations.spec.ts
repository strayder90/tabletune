import type {Page} from '@playwright/test';

import {clickTheTable, expect, openTheTable, signIn, test} from './restaurant';

const LIST = '/operations/reservations?mode=restaurant';
const row = (page: Page, guest: string) => page.getByRole('row', {name: new RegExp(guest)});

test('a booking is changed and then deleted, and the table is free again', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: 'Actions for Ada Guest'}).click();
    await page.getByRole('menuitem', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Reservation'});

    await expect(form.getByRole('button', {name: 'Save'})).toBeDisabled();
    await form.getByRole('spinbutton', {name: 'Guests'}).fill('5');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form.getByRole('alert')).toContainText('The selected table cannot accommodate this party.');
    await form.getByRole('spinbutton', {name: 'Guests'}).fill('4');
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Lovelace');
    await form.getByRole('textbox', {name: 'Notes'}).fill('Window seat');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await expect(row(page, 'Ada Lovelace')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({guestsCount: 4, notes: 'Window seat', tableId: restaurant.tableId})]);

    await page.getByRole('button', {name: 'Actions for Ada Lovelace'}).click();
    await page.getByRole('menuitem', {name: 'Delete'}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Delete'}).click();
    await expect(row(page, 'Ada Lovelace')).toHaveCount(0);
    await expect.poll(async () => restaurant.stored('reservations')).toEqual([]);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeVisible();
});

test('the cards, the search and the date each show the right guests', async ({page, restaurant}) => {
    const second = await restaurant.addTable('T2');

    await restaurant.book('Ada Guest');
    await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null, phoneNumber: '+43 660 7654321'});
    await restaurant.book('Carl Seated', {status: 'checked_in', tableId: second});
    await restaurant.book('Tom Tomorrow', {startsIn: 24});
    await signIn(page, restaurant);
    await page.goto(LIST);
    const guests = page.getByRole('row').filter({has: page.getByRole('button', {name: /^Actions for/})});

    for (const [card, guest] of [['1 Pending', 'Ada Guest'], ['1 Waiting', 'Wanda Waiting'], ['1 CHECKED', 'Carl Seated']] as const) {
        await page.getByRole('button', {name: card}).click();
        await expect(guests).toHaveCount(1);
        await expect(guests).toContainText(guest);
    }
    await page.getByRole('button', {name: '3 Total'}).click();
    await expect(guests).toHaveCount(3);

    // A guest who calls is found whatever card is open, also by phone number.
    await page.getByRole('button', {name: '1 Pending'}).click();
    await page.getByRole('textbox', {name: 'Search reservations...'}).fill('7654321');
    await expect(guests).toHaveCount(1);
    await expect(guests).toContainText('Wanda Waiting');
    await page.getByRole('textbox', {name: 'Search reservations...'}).clear();

    await page.getByRole('button', {name: 'Next work day'}).click();
    await expect(guests).toHaveCount(1);
    await expect(guests).toContainText('Tom Tomorrow');
});

test('a table that its guests have left can be given to the next ones', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Edit reservation'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Reservation'});

    await form.getByRole('combobox', {name: 'Status'}).click();
    await page.getByRole('option', {name: 'Free'}).click();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByText('Reservation updated.')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({status: 'completed', tableId: null})]);
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeVisible();
});

test('a waiting party is not given a table that is too small for it', async ({page, restaurant}) => {
    await restaurant.book('Paul Party', {status: 'waiting', tableId: null, guestsCount: 6});
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await row(page, 'Paul Party').click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await clickTheTable(page, page.getByText('This table cannot accommodate the selected party.'));
    await expect(page.getByRole('dialog', {name: 'Assign Table'})).toHaveCount(0);
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({status: 'waiting', tableId: null})]);
});
