import type {Page} from '@playwright/test';

import {expect, fillInGuest, openMenu, openTheTable, signIn, signInMember, test} from './restaurant';

const DATABASE = /localhost:8080\//;
/** Firestore only notices after a while that it is offline, and the app tries a second time. */
const NOTICED = {timeout: 45_000};

const cutConnection = (page: Page) => page.route(DATABASE, (route) => route.abort());

test('a list that cannot be read says so instead of looking empty, and comes back with the connection', async ({page, restaurant}) => {
    test.slow();
    await restaurant.book('Ada Guest');
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByRole('row', {name: /Ada Guest/})).toBeVisible();

    await cutConnection(page);
    await page.getByRole('button', {name: 'Next work day'}).click();
    await expect(page.getByRole('button', {name: 'Retry'})).toBeVisible(NOTICED);
    await expect(page.getByText('No reservations found')).toHaveCount(0);

    await page.unroute(DATABASE);
    await restaurant.book('Tom Tomorrow', {startsIn: 24});
    await expect(page.getByRole('row', {name: /Tom Tomorrow/})).toBeVisible(NOTICED);
});

test('a booking made while the connection is gone is saved when it comes back, and only once', async ({page, restaurant}) => {
    test.slow();
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Ada');
    await cutConnection(page);
    await form.getByRole('button', {name: 'Create'}).click();
    // The button cannot be pressed a second time, which would book twice.
    await expect(form.getByRole('button', {name: 'Saving...'})).toBeDisabled();
    expect(await restaurant.stored('reservations')).toEqual([]);

    await page.unroute(DATABASE);
    await expect(page.getByText('Reservation created.')).toBeVisible(NOTICED);
    expect(await restaurant.stored('reservations')).toHaveLength(1);
});

test('somebody who does not want to wait for the connection can leave the form, and nothing is booked later', async ({page, restaurant}) => {
    test.slow();
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Ada');
    await cutConnection(page);
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form.getByRole('alert')).toContainText('Still waiting for the connection.');
    await form.getByRole('button', {name: 'Cancel'}).click();
    await expect(form).toHaveCount(0);

    await page.unroute(DATABASE);
    // Firestore sends the guest it had kept. That is the moment the booking would have followed.
    await expect.poll(async () => (await restaurant.stored('guestProfiles')).length, NOTICED).toBe(1);
    await openTheTable(page);
    await fillInGuest(form, 'Tom');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible(NOTICED);
    const guests = await restaurant.stored('guestProfiles');

    expect((await restaurant.stored('reservations')).map(({guestId}) => guests.find(({id}) => id === guestId)?.firstName)).toEqual(['Tom']);
});

test('a page whose code does not arrive says so, and opens once the connection is back', async ({page, restaurant}) => {
    await page.route(/PermissionsPage/, (route) => route.abort());
    await signIn(page, restaurant);
    await openMenu(page);
    await page.getByRole('button', {name: 'Toggle Administration section'}).click();
    await page.getByTestId('roles-nav-link').click();

    await expect(page.getByText('This page could not be opened')).toBeVisible();
    await page.unroute(/PermissionsPage/);
    await page.getByRole('button', {name: 'Reload'}).click();
    // The address stayed, so the reload leads to the page that was asked for.
    await expect(page.getByRole('heading', {name: 'Roles & Permissions', exact: true})).toBeVisible();
});
