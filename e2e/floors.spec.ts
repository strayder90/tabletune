import type {Page} from '@playwright/test';

import {expect, signIn, test} from './restaurant';

async function chooseAction(page: Page, floor: string, action: string): Promise<void> {
    await page.getByRole('button', {name: `Actions for ${floor}`, exact: true}).click();
    await page.getByRole('menuitem', {name: action}).click();
}

test('a new floor is only the one in use after it is activated', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/floor-maps');
    await page.getByRole('button', {name: 'Add Floor'}).click();
    const form = page.getByRole('dialog', {name: 'New Floor Map'});

    await form.getByRole('textbox', {name: 'Name', exact: true}).fill('Terrace');
    await form.getByRole('spinbutton', {name: 'Canvas Width'}).fill('-5');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form.getByText('Must be a positive number')).toBeVisible();
    expect(await restaurant.stored('floorMaps')).toHaveLength(1);
    await form.getByRole('spinbutton', {name: 'Canvas Width'}).fill('800');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    await expect(page.getByRole('row', {name: /Terrace Inactive 800×1300/})).toBeVisible();

    await chooseAction(page, 'Terrace', 'Activate');
    await expect(page.getByRole('row', {name: /Terrace Active/})).toBeVisible();
    await expect(page.getByRole('row', {name: /Dining Room Inactive/})).toBeVisible();
    await expect.poll(async () => (await restaurant.stored('floorMaps')).filter(({activeMap}) => activeMap).map(({name}) => name)).toEqual(['Terrace']);
});

test('a copy of a floor has tables of its own', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/floor-maps');
    await chooseAction(page, 'Dining Room', 'Duplicate');
    await expect(page.getByText(/^Created .*The copy is inactive\.$/)).toBeVisible();

    const copy = (await restaurant.stored('floorMaps')).find(({id}) => id !== restaurant.floorId)!;
    const tables = (await restaurant.stored('tables')).map(({floorMapId, label}) => ({floorMapId, label}));

    expect(copy).toMatchObject({venueId: restaurant.venueId, activeMap: false, canvasWidth: 1000});
    expect(tables).toHaveLength(2);
    expect(tables).toContainEqual({floorMapId: copy.id, label: 'T1'});

    // Deleting the copy leaves the original and its table alone.
    await chooseAction(page, copy.name, 'Delete');
    await page.getByRole('dialog', {name: 'Delete Floor Map?'}).getByRole('button', {name: 'Delete'}).click();
    await expect(page.getByRole('button', {name: `Actions for ${copy.name}`, exact: true})).toHaveCount(0);
    await expect.poll(async () => (await restaurant.stored('tables')).map(({id}) => id)).toEqual([restaurant.tableId]);
});

test('a floor that an event uses cannot be deleted, and the message names the event', async ({page, restaurant}) => {
    await restaurant.addEvent({name: 'Jazz night', startsIn: 24});
    await signIn(page, restaurant);
    await page.goto('/floor-maps');
    await chooseAction(page, 'Dining Room', 'Delete');
    await page.getByRole('dialog', {name: 'Delete Floor Map?'}).getByRole('button', {name: 'Delete'}).click();
    await expect(page.getByText('Used by events (1):')).toBeVisible();
    await expect(page.getByRole('listitem').filter({hasText: 'Jazz night'})).toBeVisible();
    expect(await restaurant.stored('floorMaps')).toHaveLength(1);
    expect(await restaurant.stored('tables')).toHaveLength(1);
});
