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
