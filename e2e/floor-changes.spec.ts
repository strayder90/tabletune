/** What happens to changes in the floor editor that are not saved, cannot be saved, or come too late. */
import type {Page} from '@playwright/test';

import {expect, floorPlan, signIn, test, type Restaurant} from './restaurant';

const DATABASE = /localhost:8080\//;
const count = (page: Page, text: string) => page.getByText(text, {exact: true});

async function openEditor(page: Page, {floorId}: Restaurant): Promise<void> {
    await page.goto('/floor-maps');
    await page.goto(`/floor-maps/floors/${floorId}/edit`);
    await expect(count(page, '1 table')).toBeVisible();
}

async function addTable(page: Page): Promise<void> {
    await page.getByRole('button', {name: 'Tables and Seating section'}).click();
    await page.getByRole('button', {name: 'Place Round table'}).dragTo(floorPlan(page), {targetPosition: {x: 150, y: 250}});
    await expect(count(page, '2 tables')).toBeVisible();
    await expect(page.getByText('Unsaved changes')).toBeVisible();
}

/** The table stands in the middle of the room, and the room in the middle of the editor. */
async function removeTheTable(page: Page): Promise<void> {
    await floorPlan(page).click();
    await page.getByRole('button', {name: 'Delete table'}).click();
    await expect(count(page, '0 tables')).toBeVisible();
}

test('leaving the editor with unsaved changes asks first, and only Yes throws them away', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await openEditor(page, restaurant);
    await addTable(page);
    const question = page.getByRole('dialog', {name: 'Unsaved changes'});
    const leave = page.getByRole('button', {name: /back|exit/i}).first();

    await leave.click();
    await expect(question).toContainText('Your unsaved changes will be lost.');
    await question.getByRole('button', {name: 'No'}).click();
    await expect(question).toBeHidden();
    await expect(count(page, '2 tables')).toBeVisible();

    await leave.click();
    await question.getByRole('button', {name: 'Yes'}).click();
    await page.waitForURL('**/floor-maps');
    expect(await restaurant.stored('tables')).toHaveLength(1);
    await openEditor(page, restaurant);
});

test('Discard brings the saved floor back, and there is nothing left to save', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await openEditor(page, restaurant);
    await addTable(page);
    await page.getByRole('button', {name: 'Discard'}).click();
    await expect(count(page, '1 table')).toBeVisible();
    await expect(page.getByText('No unsaved changes')).toBeVisible();
    expect(await restaurant.stored('tables')).toHaveLength(1);
});

test('a deleted table is gone for everyone after the save, and its deletion can be undone before', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await openEditor(page, restaurant);
    await removeTheTable(page);
    await page.getByRole('button', {name: 'Undo', exact: true}).click();
    await expect(count(page, '1 table')).toBeVisible();
    await page.getByRole('button', {name: 'Redo', exact: true}).click();
    await expect(count(page, '0 tables')).toBeVisible();
    expect(await restaurant.stored('tables')).toHaveLength(1);
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    await expect(page.getByText('No unsaved changes')).toBeVisible();
    expect(await restaurant.stored('tables')).toEqual([]);
});

test('a table with a booking cannot be deleted, and the editor says which one', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await openEditor(page, restaurant);
    await removeTheTable(page);
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    await expect(page.getByRole('alert').filter({hasText: 'Table T1 is referenced by a reservation and cannot be deleted.'})).toBeVisible();
    expect(await restaurant.stored('tables')).toHaveLength(1);
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({tableId: restaurant.tableId})]);

    // The advice in the message works.
    await page.getByRole('button', {name: 'Undo', exact: true}).click();
    await expect(count(page, '1 table')).toBeVisible();
});

test('changes that cannot be saved stay in the editor and are saved once the connection is back', async ({page, restaurant}) => {
    test.slow();
    await signIn(page, restaurant);
    await openEditor(page, restaurant);
    await addTable(page);
    await page.route(DATABASE, (route) => route.abort());
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    await expect(page.getByText('No unsaved changes')).toHaveCount(0);
    expect(await restaurant.stored('tables')).toHaveLength(1);
    await expect(count(page, '2 tables')).toBeVisible();

    await page.unroute(DATABASE);
    await expect(page.getByText('No unsaved changes')).toBeVisible({timeout: 45_000});
    expect(await restaurant.stored('tables')).toHaveLength(2);
    await page.reload();
    await expect(count(page, '2 tables')).toBeVisible();
});
