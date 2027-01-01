import type {Page} from '@playwright/test';

import {expect, signIn, test} from './restaurant';

test('New Floor Map centers the background picker on desktop', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.setViewportSize({width: 1440, height: 900});
    await page.goto('/floor-maps/add');
    const swatch = page.getByRole('button', {name: 'Choose background color'});
    const picker = page.getByRole('dialog', {name: 'Background color'});

    await swatch.click();
    await expect(picker).toHaveCSS('opacity', '1');
    await expect.poll(async () => {
        const panel = (await picker.boundingBox())!;

        return Math.abs(panel.x + panel.width / 2 - 720) <= 1 && Math.abs(panel.y + panel.height / 2 - 450) <= 1;
    }).toBe(true);
    await picker.getByRole('button', {name: 'Cancel'}).click();
    await expect(swatch).toBeFocused();
});

test('Edit Floor Map centers the phone picker above navigation even after resizing', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.setViewportSize({width: 390, height: 844});
    await page.goto(`/floor-maps/${restaurant.floorId}/edit`);
    const swatch = page.getByRole('button', {name: 'Choose background color'});
    const picker = page.getByRole('dialog', {name: 'Background color'});

    await swatch.click();
    await expect.poll(async () => {
        const panel = (await picker.boundingBox())!;

        return Math.abs(panel.x + panel.width / 2 - 195) <= 1 && Math.abs(panel.y + panel.height / 2 - 384) <= 1;
    }).toBe(true);
    await page.setViewportSize({width: 360, height: 640});
    await expect.poll(async () => {
        const panel = await picker.boundingBox();

        return panel && Math.abs(panel.x + panel.width / 2 - 180) <= 1 && Math.abs(panel.y + panel.height / 2 - 282) <= 1
            && panel.y >= 15 && panel.y + panel.height <= 640 - 76;
    }).toBe(true);
    // It still grows while it opens, and everything in it with it.
    await expect(picker).toHaveCSS('opacity', '1');
    await picker.getByLabel('HEX', {exact: true}).fill('#fe4365');
    const apply = picker.getByRole('button', {name: 'Apply'});

    await expect(apply).toBeInViewport({ratio: 1});
    expect(await apply.evaluate((button) => getComputedStyle(button.parentElement!).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    const actions = await apply.boundingBox();

    await picker.getByRole('button', {name: 'Preset colors #111827'}).scrollIntoViewIfNeeded();
    expect(await apply.boundingBox()).toEqual(actions);
    await apply.click();
    await expect(page.getByLabel('Background color HEX', {exact: true})).toHaveValue('#fe4365');
});

for (const width of [390, 1280]) {
    test(`import a TableTune file from New Floor Map at ${width}px`, async ({page, restaurant}) => {
        await signIn(page, restaurant);
        await page.setViewportSize({width, height: 844});
        await page.goto('/floor-maps/add');
        const dialog = page.getByRole('dialog', {name: 'New Floor Map'});
        const pick = async (json: string) => {
            const chooser = page.waitForEvent('filechooser');

            await dialog.getByRole('button', {name: 'Import floor map'}).click();
            await (await chooser).setFiles({name: 'plan.json', mimeType: 'application/json', buffer: Buffer.from(json)});
        };

        await pick('{}');
        await expect(dialog.getByText('This file is not a TableTune floor plan.')).toBeVisible();
        await pick(JSON.stringify({
            format: 'tabletune-floor-plan', version: 2,
            floor: {name: 'Terrace', canvasWidth: 850, canvasHeight: 700, gridStep: 24, backgroundColor: '#333333', structureElements: []},
            tables: [{label: 'A4', shape: 'square', capacity: 4, positionX: 120, positionY: 210, width: 75, height: 75, rotation: 0}],
        }));
        await expect(dialog.getByText(/1 floor · 1 table/)).toBeVisible();
        expect(await restaurant.stored('floorMaps')).toHaveLength(1);
        await dialog.getByRole('textbox', {name: /Name/}).fill('Patio');
        await dialog.getByRole('button', {name: 'Create', exact: true}).click();
        await expect(dialog).toBeHidden();
        await page.reload();
        await expect(page.getByText('Patio', {exact: true}).first()).toBeVisible();
        const maps = await restaurant.stored('floorMaps');
        const copy = maps.find(({name}) => name === 'Patio')!;

        expect(maps).toHaveLength(2);
        expect(copy).toMatchObject({activeMap: false, venueId: restaurant.venueId, canvasWidth: 850});
        expect(await restaurant.stored('tables')).toContainEqual(expect.objectContaining({floorMapId: copy.id, label: 'A4', positionX: 120}));
    });
}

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
