import type {Page} from '@playwright/test';

import {expect, fillInGuest, openTheTable, signIn, test} from './restaurant';

const counts = async (page: Page, expected: {reserved: string; available: string}) => {
    await expect(page.getByTestId('table-count-reserved')).toContainText(expected.reserved);
    await expect(page.getByTestId('table-count-available')).toContainText(expected.available);
};

test('a table booked for an event counts as taken there and stays free for the restaurant before it', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await signIn(page, restaurant);
    await page.goto(`/operations/tables/events/${eventId}/manage`);
    await counts(page, {reserved: '0', available: '1'});

    await page.goto(`/operations/events/${eventId}/floors/${restaurant.floorId}`);
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Eve');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({eventId, tableId: restaurant.tableId, status: 'confirmed'})]);

    await page.goto(`/operations/tables/events/${eventId}/manage`);
    await counts(page, {reserved: '1', available: '0'});
    await expect(page.getByText('Eve Guest')).toBeVisible();
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeVisible();
});

test('guests of the restaurant and of an event cannot be given the same table at the same time', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: -1});

    await signIn(page, restaurant);
    await page.goto(`/operations/events/${eventId}/floors/${restaurant.floorId}/tables/${restaurant.tableId}/add`);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Eve');
    // Somebody else books the table for the restaurant while the form is still open.
    await restaurant.book('Ada Guest');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form.getByRole('alert')).toContainText('already reserved');
    await expect(form.getByRole('textbox', {name: 'First Name'})).toHaveValue('Eve');
    expect(await restaurant.stored('reservations')).toHaveLength(1);
});

test('a guest on the wait list of an event is given a table on its floor', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Night', {eventId, startsIn: 24, status: 'waiting', tableId: null});
    await signIn(page, restaurant);
    await page.goto(`/operations/reservations?eventId=${eventId}`);
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await page.getByRole('row', {name: /Eve Night/}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign reservation to a table'}).click();
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'Assign Table'})).toContainText('Assign Eve Night to table T1?');
    await page.getByRole('dialog', {name: 'Assign Table'}).getByRole('button', {name: 'Assign'}).click();
    await page.waitForURL('**/operations/reservations');
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({tableId: restaurant.tableId, status: 'confirmed'})]);
});
