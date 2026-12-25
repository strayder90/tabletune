import {readFile} from 'node:fs/promises';

import {expect, floorPlan, signIn, test} from './restaurant';

test('tables that are moved and added in the editor are there for everyone once the plan is saved', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto(`/floor-maps/floors/${restaurant.floorId}/edit`);
    await expect(page.getByText('1 table', {exact: true})).toBeVisible();
    const floor = floorPlan(page);
    const box = (await floor.boundingBox())!;
    const middle = {x: box.x + box.width / 2, y: box.y + box.height / 2};

    await page.mouse.move(middle.x, middle.y);
    await page.mouse.down();
    await page.mouse.move(middle.x + 150, middle.y, {steps: 10});
    await page.mouse.up();

    await page.getByRole('button', {name: 'Tables and Seating section'}).click();
    await page.getByRole('button', {name: 'Place Round table'}).dragTo(floor, {targetPosition: {x: box.width / 4, y: box.height / 2}});
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();

    // Nothing reaches the other staff before it is saved.
    expect(await restaurant.stored('tables')).toHaveLength(1);
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    await expect(page.getByText('No unsaved changes')).toBeVisible();
    const tables = await restaurant.stored('tables');

    expect(tables).toHaveLength(2);
    expect(tables.find(({id}) => id === restaurant.tableId)!.positionX).toBeGreaterThan(540);
    await page.reload();
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();
});

test('a floor saved to a file can be brought back as a new floor, and the original stays as it is', async ({page, restaurant}) => {
    await restaurant.addTable('T2', {capacity: 6});
    await signIn(page, restaurant);
    await page.goto(`/floor-maps/floors/${restaurant.floorId}/edit`);
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();

    const saved = page.waitForEvent('download');

    await page.getByRole('button', {name: 'Floor menu'}).click();
    await page.getByRole('menuitem', {name: 'Export floor plan'}).click();
    const file = {name: 'floor.json', mimeType: 'application/json', buffer: await readFile(await (await saved).path())};
    const importFile = async (content: typeof file) => {
        const chooser = page.waitForEvent('filechooser');

        await page.getByRole('button', {name: 'Floor menu'}).click();
        await page.getByRole('menuitem', {name: 'Import floor plan'}).click();
        await (await chooser).setFiles(content);
    };

    await importFile({...file, buffer: Buffer.from('{"not": "a floor"}')});
    await expect(page.getByRole('alert')).toBeVisible();
    expect(await restaurant.stored('floorMaps')).toHaveLength(1);

    await importFile(file);
    await expect.poll(async () => (await restaurant.stored('floorMaps')).length).toBe(2);
    const copy = (await restaurant.stored('floorMaps')).find(({id}) => id !== restaurant.floorId)!;

    await page.waitForURL(`**/floor-maps/floors/${copy.id}/edit`);
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();
    expect(copy.activeMap).toBe(false);
    const tables = await restaurant.stored('tables');
    const on = (floorId: string) => tables.filter(({floorMapId}) => floorMapId === floorId).map(({label, capacity}) => `${label}:${capacity}`).sort();

    expect(on(copy.id)).toEqual(on(restaurant.floorId));
});
