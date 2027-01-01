import type {Locator, Page} from '@playwright/test';

import {expect, fillInGuest, floorPlan, signInMember, test} from './restaurant';

test.use({viewport: {width: 402, height: 874}, hasTouch: true, isMobile: true});

function camera(page: Page) {
    return page.evaluate(() => {
        type Stage = {rotation(): number; scaleX(): number; width(): number; height(): number;
            find(selector: string): Array<{getAbsoluteRotation(): number}>};
        const stage = (window as unknown as {Konva: {stages: Stage[]}}).Konva.stages.at(-1)!;

        return {angle: stage.rotation(), scale: stage.scaleX(), w: stage.width(), h: stage.height(),
            labels: stage.find('Text').map((label) => Math.round(label.getAbsoluteRotation()))};
    });
}

test('wide floor fits vertically and a tap books the correct off-centre table', async ({page, restaurant}) => {
    const id = await restaurant.addTable('T2');
    const before = await restaurant.stored('tables');

    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.getByRole('button', {name: 'Open Floor Map'}).click();
    await expect(floorPlan(page)).toBeVisible();
    await expect.poll(async () => (await camera(page)).labels.length).toBe(2);
    const {angle, scale, w, h, labels} = await camera(page);

    expect(angle).toBe(90);
    expect(scale).toBeCloseTo(Math.min((w - 16) / 700, (h - 16) / 1000));
    for (const angle of labels) expect(angle).toBeCloseTo(0);
    // The stored centre (140,140) turns to (560,140), relative to the rotated room's centre (350,500).
    await floorPlan(page).tap({position: {x: w / 2 + 210 * scale, y: h / 2 - 360 * scale}});
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await expect(form).toBeVisible();
    await fillInGuest(form, 'Ada');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect.poll(async () => (await restaurant.stored('reservations')).map((item) => item.tableId)).toEqual([id]);
    expect((await restaurant.stored('tables')).map(({id, positionX, positionY, rotation}) => ({id, positionX, positionY, rotation})))
        .toEqual(before.map(({id, positionX, positionY, rotation}) => ({id, positionX, positionY, rotation})));
});

test('manual turns survive recenter, resize and reload without editing the floor', async ({page, restaurant}) => {
    const before = await restaurant.stored('floorMaps');

    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.getByRole('button', {name: 'Open Floor Map'}).click();
    const turn = page.getByRole('button', {name: 'Rotate floor map clockwise'});
    const recenter = page.getByRole('button', {name: 'recenter floor map'});

    await expect(turn).toBeVisible();
    expect((await turn.boundingBox())!.x).toBeLessThan((await recenter.boundingBox())!.x);
    const original = await camera(page);
    const blank = {position: {x: original.w / 3, y: original.h / 3}};

    await floorPlan(page).tap(blank);
    await floorPlan(page).tap(blank);
    await expect.poll(async () => (await camera(page)).scale).toBeGreaterThan(original.scale);
    await recenter.tap();
    await expect.poll(async () => (await camera(page)).scale).toBeCloseTo(original.scale);
    await page.setViewportSize({width: 874, height: 402});
    await expect.poll(async () => (await camera(page)).angle).toBe(0);
    await page.setViewportSize({width: 402, height: 874});
    await expect.poll(async () => (await camera(page)).angle).toBe(90);
    for (const angle of [180, 270, 0]) {
        await turn.tap();
        await expect.poll(async () => (await camera(page)).angle).toBe(angle);
    }
    await recenter.tap();
    await page.reload();
    await expect(turn).toBeVisible();
    await expect.poll(async () => (await camera(page)).angle).toBe(0);
    await turn.tap();
    await page.setViewportSize({width: 874, height: 402});
    await expect.poll(async () => (await camera(page)).angle).toBe(90);
    await page.setViewportSize({width: 1440, height: 900});
    await expect(turn).toBeHidden();
    await expect.poll(async () => (await camera(page)).angle).toBe(0);
    await page.setViewportSize({width: 402, height: 874});
    await expect(turn).toBeVisible();
    await expect.poll(async () => (await camera(page)).angle).toBe(90);
    expect(await restaurant.stored('floorMaps')).toEqual(before);
});

test('tablet users keep their chosen angle across orientation changes and reload', async ({page, restaurant}) => {
    await page.setViewportSize({width: 820, height: 1180});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.getByRole('button', {name: 'Open Floor Map'}).click();
    const turn = page.getByRole('button', {name: 'Rotate floor map clockwise'});
    const recenter = page.getByRole('button', {name: 'recenter floor map'});

    await expect(turn).toBeVisible();
    const angle = ((await camera(page)).angle + 90) % 360;

    await turn.tap();
    for (const [width, height] of [[1180, 820], [1024, 768], [1366, 1024], [768, 1024]]) {
        await page.setViewportSize({width, height});
        await expect(turn).toBeVisible();
        expect((await turn.boundingBox())!.x).toBeLessThan((await recenter.boundingBox())!.x);
        await recenter.tap();
        await expect.poll(async () => (await camera(page)).angle).toBe(angle);
    }
    await page.reload();
    await expect(turn).toBeVisible();
    await expect.poll(async () => (await camera(page)).angle).toBe(angle);
});

test('the floor of an event, of a guest without a table and of the dashboard can be turned as well', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: -1});
    const reservationId = await restaurant.book('Eve Guest', {eventId, startsIn: -1});
    const before = await restaurant.stored('reservations');

    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto(`/operations/events/${eventId}/floors/${restaurant.floorId}`);
    await expect(floorPlan(page)).toBeVisible();
    await expect.poll(async () => (await camera(page)).angle).toBe(90);
    await page.getByRole('button', {name: 'Rotate floor map clockwise'}).tap();
    await expect.poll(async () => (await camera(page)).angle).toBe(180);

    // One choice per floor and person, whatever the page is about.
    for (const path of [`/operations/reservations/${eventId}/floors/${restaurant.floorId}/tables/${restaurant.tableId}/edit`,
        `/operations/reservations/assign/${reservationId}`, '/operations/reservations/floor']) {
        await page.goto(path);
        await expect(floorPlan(page)).toBeVisible();
        await expect.poll(async () => (await camera(page)).angle).toBe(180);
    }

    await page.goto('/dashboard');
    const preview = page.getByRole('img', {name: /floor/i});
    const size = async () => (await preview.boundingBox())!;

    await expect(preview).toBeVisible();
    expect((await size()).width).toBeGreaterThan((await size()).height);
    await page.getByRole('button', {name: 'Rotate floor clockwise'}).tap();
    await expect.poll(async () => (await size()).height > (await size()).width).toBe(true);
    expect(await restaurant.stored('reservations')).toEqual(before);
});

test('the floors of the overview and the button that turns them fit inside their card on every phone', async ({page, restaurant}) => {
    await restaurant.addSecondFloor();
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/dashboard');
    const card = page.locator('.MuiPaper-root').filter({has: page.getByText('FLOOR PREVIEW')}).last();
    const floors = page.getByRole('group', {name: 'Floor level'});
    const turn = page.getByRole('button', {name: 'Rotate floor clockwise'});
    const edges = async (item: Locator) => {
        const {x, width} = (await item.boundingBox())!;

        return {left: x, right: x + width};
    };

    for (const width of [320, 360, 402, 600]) {
        await page.setViewportSize({width, height: 874});
        await expect(turn).toBeVisible();
        // The icon stands before the two buttons.
        await expect.poll(async () => (await edges(floors.locator('..'))).left).toBeGreaterThanOrEqual((await edges(card)).left + 16);
        expect((await edges(floors)).right).toBeLessThan((await edges(turn)).left);
        expect((await edges(turn)).right).toBeLessThanOrEqual((await edges(card)).right - 16);
    }
    await page.getByRole('button', {name: 'Floor 2'}).tap();
    await expect(page.getByRole('button', {name: 'Floor 2'})).toHaveAttribute('aria-pressed', 'true');
});

test.describe('desktop pointer', () => {
    test.use({viewport: {width: 1280, height: 850}, isMobile: false, hasTouch: false});

    test('rotation is available in a tablet-sized window only', async ({page, restaurant}) => {
        await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
        await page.getByRole('button', {name: 'Open Floor Map'}).click();
        const turn = page.getByRole('button', {name: 'Rotate floor map clockwise'});

        await expect(floorPlan(page)).toBeVisible();
        await expect(turn).toBeHidden();
        await page.setViewportSize({width: 1050, height: 760});
        await expect(turn).toBeVisible();
        await turn.click();
        await expect.poll(async () => (await camera(page)).angle).toBe(90);
        await page.setViewportSize({width: 1280, height: 850});
        await expect(turn).toBeHidden();
        await expect.poll(async () => (await camera(page)).angle).toBe(0);
    });
});
