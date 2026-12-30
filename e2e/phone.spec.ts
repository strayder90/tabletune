import type {Locator, Page} from '@playwright/test';

import {clickTheTable, expect, fillInGuest, floorPlan, openTheTable, signInMember, test} from './restaurant';

test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

test('a hostess books and checks in a guest with the bar at the bottom of a phone', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.getByRole('button', {name: 'Open Floor Map'}).click();
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Ada');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();

    await page.getByRole('button', {name: 'Reservations', exact: true}).click();
    const card = page.getByTestId('reservation-card');

    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Ada Guest');
    await card.click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Check', exact: true}).click();
    await page.getByRole('dialog').getByRole('button', {name: /Check/}).last().click();
    await expect.poll(async () => (await restaurant.stored('reservations')).map(({status}) => status)).toEqual(['checked_in']);
});

test('the message about a taken table is not hidden by the bar at the bottom', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/reservations?mode=restaurant');
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await page.getByTestId('reservation-card').filter({hasText: 'Wanda Waiting'}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    const message = page.getByRole('alert').filter({hasText: 'Table has a different reservation assigned.'});

    await clickTheTable(page, message);
    // It slides in, and goes away by itself. Tapping again brings it back.
    const [banner, bar] = [await message.boundingBox(), await page.locator('.MuiBottomNavigation-root').boundingBox()];

    expect(banner!.y + banner!.height).toBeLessThan(bar!.y);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a hostess looks for a guest and at another day in the filters of the floor', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/reservations/floor');
    const filters = page.getByRole('dialog', {name: 'Floor Filters'});
    const openFilters = () => page.getByRole('button', {name: 'Filters', exact: true}).click();
    const closeFilters = async () => {
        await filters.getByRole('button', {name: 'Close filters'}).click();
        await expect(filters).toBeHidden();
    };

    await openFilters();
    await filters.getByPlaceholder('Search for guests...').fill('nobody');
    await expect(filters.getByText('No table found')).toBeVisible();
    await filters.getByPlaceholder('Search for guests...').fill('ada');
    await expect(filters.getByText('No table found')).toBeHidden();
    await filters.getByRole('button', {name: 'Next day'}).click();
    await closeFilters();
    await expect(page.getByText(/^Showing /)).toBeVisible();
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'New Reservation'}).getByRole('button', {name: 'Cancel'}).click();
    await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeHidden();

    await openFilters();
    await filters.getByRole('button', {name: 'Today'}).click();
    await closeFilters();
    await expect(page.getByText(/^Showing /)).toBeHidden();
    await clickTheTable(page, page.getByRole('dialog', {name: 'Table T1'}));
    await expect(page.getByRole('dialog', {name: 'Table T1'})).toContainText('Ada Guest');
});

test('a hostess finds one of many booked guests without the keyboard in the way, and gives them the table', async ({page, restaurant}) => {
    for (let i = 1; i <= 14; i++) await restaurant.book(`Walkin Number${i}`, {tableId: null, startsIn: i / 60});
    await restaurant.book('Zoe Late', {tableId: null, startsIn: 1});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await form.getByRole('switch', {name: 'Add scheduled reservation'}).tap();
    await form.getByRole('button', {name: 'Choose guest'}).tap();
    const guests = page.getByRole('dialog', {name: 'Choose guest'});
    const search = guests.getByPlaceholder('Search scheduled reservations');

    await expect(guests.getByRole('option').nth(7)).toBeInViewport({ratio: 1});
    await expect(search).not.toBeFocused();
    await guests.getByRole('option').first().tap();
    await expect(guests).toBeHidden();
    // It was the wrong one: only the guest who is chosen last gets the table.
    await form.getByRole('button', {name: /^Walkin Number1 .*Change$/}).tap();
    await search.fill('zoe');
    await expect(guests.getByRole('option')).toHaveCount(1);
    // The keyboard takes the lower half of the screen.
    await expect.poll(async () => {
        const found = await guests.getByRole('option').boundingBox();

        return found ? found.y + found.height : Infinity;
    }).toBeLessThan(400);
    await guests.getByRole('option').tap();
    await expect(guests).toBeHidden();
    await expect(form.getByRole('button', {name: /^Zoe Late.*Change$/})).toBeVisible();
    await form.getByRole('button', {name: 'Create'}).tap();
    await expect(form).toBeHidden();
    const seated = (await restaurant.stored('reservations')).filter((reservation) => reservation.tableId);
    expect(seated).toEqual([expect.objectContaining({tableId: restaurant.tableId, guestName: {firstName: 'Zoe', lastName: 'Late'}})]);
});

test('a hostess finds the table of a guest on the overview', async ({page, restaurant}) => {
    await page.setViewportSize({width: 344, height: 882});
    await restaurant.addTable('T2');
    await restaurant.book('Aleksandra Golubovic');
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));

    const icon = page.getByRole('button', {name: 'Search the floor'});
    const search = page.getByRole('textbox', {name: 'Search for guests or tables'});
    const found = page.getByTestId(/^highlight-/);

    await icon.click();
    await expect(search).toBeFocused();
    await expect(icon).toBeHidden();
    await search.fill('aleksandra golubovic');
    await expect(page.getByTestId(`highlight-${restaurant.tableId}`)).toBeVisible();
    await expect(found).toHaveCount(1);
    await expect(page.getByText('T1 · Aleksandra Golubovic · Reserved')).toBeVisible();
    // The icon makes way so that a long name can be read in full, also on a narrow phone.
    await expect.poll(() => search.evaluate((field) => field.scrollWidth - field.clientWidth)).toBeLessThanOrEqual(0);

    // Another name can be typed at once, without a second tap on the field.
    await page.getByRole('button', {name: 'Clear search'}).click();
    await expect(search).toBeFocused();
    await expect(found).toHaveCount(0);
    await page.keyboard.type('t2');
    await expect(found).toHaveCount(1);

    await page.getByRole('img', {name: /^Floor preview/}).click();
    await expect(search).toBeHidden();
    await expect(icon).toBeVisible();
    await expect(found).toHaveCount(0);
});

test('switching the page shows a loader in the middle of the screen at once, not the old page', async ({page, restaurant}) => {
    let deliver = () => {};
    const isDelivered = new Promise<void>((resolve) => { deliver = resolve; });

    // The code of the next page is still on its way, as on a slow connection.
    await page.route(/PermissionsPage/, async (route) => {
        await isDelivered;
        await route.continue();
    });
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await expect(page.getByRole('heading', {name: 'Overview'})).toBeVisible();
    await page.getByRole('button', {name: 'Menu'}).click();
    await page.getByRole('button', {name: 'Toggle Administration section'}).click();
    await page.getByTestId('roles-nav-link').click();

    const loader = page.getByRole('progressbar', {name: 'Loading'});

    await expect(loader).toBeVisible();
    // The bar stays in reach, so nobody has to wait for a page they no longer want.
    await expect(page.getByRole('button', {name: 'Reservations', exact: true})).toBeInViewport();
    await expect(page.getByRole('heading', {name: 'Overview'})).toBeHidden();
    await expect(page.getByRole('button', {name: 'Close menu'})).toBeHidden();
    const {x, y, width, height} = (await loader.boundingBox())!;

    expect(Math.abs(x + width / 2 - 390 / 2)).toBeLessThan(2);
    expect(Math.abs(y + height / 2 - 844 / 2)).toBeLessThan(2);
    deliver();
    await expect(page.getByRole('heading', {name: 'Roles & Permissions', exact: true})).toBeVisible();
    await expect(loader).toBeHidden();
});

test('the bar at the bottom stays while pages change, and their code is there before they are opened', async ({page, restaurant}) => {
    const pageCode: string[] = [];
    const lastPage = page.waitForResponse(/AnalyticsPage/, {timeout: 60_000});

    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await expect(page.getByRole('heading', {name: 'Overview'})).toBeVisible();
    await lastPage;
    page.on('request', (request) => { if (/\w+Page\b/.test(new URL(request.url()).pathname)) pageCode.push(request.url()); });

    // Looks at every single frame, because a bar that is gone for a moment is what people see as a flicker.
    await page.evaluate(() => {
        const watch = window as unknown as {framesWithoutBar: number};

        watch.framesWithoutBar = 0;
        requestAnimationFrame(function look() {
            if (!document.querySelector('.MuiBottomNavigation-root')?.checkVisibility()) watch.framesWithoutBar++;
            requestAnimationFrame(look);
        });
    });

    for (const [tab, heading] of [['Events', 'Events'], ['Reservations', 'Reservations'], ['Overview', 'Overview']] as const) {
        await page.getByRole('button', {name: tab, exact: true}).click();
        await expect(page.getByRole('heading', {name: heading, exact: true})).toBeVisible();
    }

    // Floor Maps is a part of the app of its own, so the way there is the hardest one for the bar.
    await page.getByRole('button', {name: 'Menu', exact: true}).click();
    await page.getByTestId('floor-maps-nav-link').click();
    await expect(page.getByRole('heading', {name: 'Floor Maps', exact: true})).toBeVisible();
    await page.getByRole('button', {name: 'Overview', exact: true}).click();
    await expect(page.getByRole('heading', {name: 'Overview'})).toBeVisible();

    expect(await page.evaluate(() => (window as unknown as {framesWithoutBar: number}).framesWithoutBar)).toBe(0);
    expect(pageCode).toEqual([]);
});

test('no page has to be scrolled sideways on the narrowest phone', async ({page, restaurant}) => {
    await restaurant.addEvent({name: 'A very long name of an event with many guests'});
    await restaurant.book('Maximiliana Featherstonehaugh-Cholmondeley');
    await page.setViewportSize({width: 320, height: 640});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));

    for (const [path, heading] of [
        ['/dashboard', 'Overview'], ['/operations/reservations', 'Reservations'], ['/operations/events', 'Events'], ['/operations/schedule', 'Scheduler'],
        ['/operations/tables', 'Tables'], ['/admin/staff', 'Users'], ['/admin/roles', 'Roles & Permissions'], ['/floor-maps', 'Floor Maps'],
        ['/venues', 'Venues'], ['/analytics', 'Analytics & Reports'], ['/admin/settings/account', 'Account'],
    ] as const) {
        await page.goto(path);
        await expect(page.getByRole('heading', {name: heading, exact: true}), path).toBeVisible();
        await expect(page.getByRole('progressbar'), path).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(320);
    }
});

type Finger = {x: number; y: number};

/** Puts fingers on the screen, moves them through the given places and lifts them again. */
async function moveFingers(page: Page, [first, ...rest]: Finger[][]): Promise<void> {
    const browser = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', fingers: Finger[]) => browser.send('Input.dispatchTouchEvent', {
        type, touchPoints: fingers.map((finger, id) => ({...finger, id})),
    });

    await touch('touchStart', first);

    let down = first.length;

    for (const fingers of rest) {
        await touch(fingers.length > down ? 'touchStart' : 'touchMove', fingers);
        down = fingers.length;
    }
    // Lifted at once, the page would glide on, and a browser takes the next tap only as a sign to stop.
    await page.waitForTimeout(150);
    await touch('touchEnd', []);
    await browser.detach();
}

/** Spreads two fingers over the middle of something on the page. */
async function spreadFingers(page: Page, target: Locator): Promise<void> {
    const box = (await target.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];

    // Chrome only takes it for a pinch when the fingers end up well apart.
    await moveFingers(page, [40, 50, 60, 70, 80, 90, 100].map((distance) => [{x: x - distance, y}, {x: x + distance, y}]));
}

/** Moves one finger over the page, up for a negative distance. */
async function swipe(page: Page, distance: number): Promise<void> {
    await moveFingers(page, Array.from({length: 11}, (_, step) => [{x: 170, y: 300 + distance * step / 10}]));
}

test('the bar at the bottom makes room while a finger moves up and still leads to every page', async ({page, restaurant}) => {
    await page.setViewportSize({width: 344, height: 600});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    const reservations = page.getByRole('button', {name: 'Reservations', exact: true});
    const buttonWidth = async () => (await reservations.boundingBox())!.width;

    await expect(page.getByRole('button', {name: 'Open Floor Map'})).toBeVisible();
    const fullWidth = await buttonWidth();

    await swipe(page, -150);
    await expect.poll(buttonWidth).toBeLessThan(fullWidth - 10);
    // Still wide enough for a thumb.
    expect(await buttonWidth()).toBeGreaterThanOrEqual(44);
    await swipe(page, 60);
    await expect.poll(buttonWidth).toBe(fullWidth);

    await swipe(page, -150);
    await expect.poll(buttonWidth).toBeLessThan(fullWidth - 10);
    await reservations.tap();
    await expect(page.getByRole('heading', {name: 'Reservations', exact: true})).toBeVisible();
    await expect.poll(buttonWidth).toBe(fullWidth);
});

const pageZoom = (page: Page) => page.evaluate(() => window.visualViewport!.scale);
const floorZoom = (page: Page) => page.evaluate(() => (window as unknown as {Konva: {stages: {scaleX: () => number}[]}}).Konva.stages.at(-1)!.scaleX());

test('two fingers enlarge a page, but on a floor map only the floor', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    const openFloor = page.getByRole('button', {name: 'Open Floor Map'});

    await expect(openFloor).toBeVisible();
    await spreadFingers(page, openFloor);
    await expect.poll(() => pageZoom(page)).toBeGreaterThan(1.5);

    // An enlarged page would show nothing but the floor, which takes every finger, so there would be no way back.
    // Playwright misses its target on an enlarged page, so this button is pressed with the keyboard.
    await openFloor.press('Enter');
    await expect(floorPlan(page)).toBeVisible();
    await expect.poll(() => pageZoom(page)).toBe(1);

    const before = await floorZoom(page);

    await spreadFingers(page, floorPlan(page));
    await expect.poll(() => floorZoom(page)).toBeGreaterThan(before * 1.2);
    expect(await pageZoom(page)).toBe(1);
    await spreadFingers(page, page.getByRole('button', {name: 'Reservations', exact: true}));
    expect(await pageZoom(page)).toBe(1);

    await page.getByRole('button', {name: 'Reservations', exact: true}).click();
    const heading = page.getByRole('heading', {name: 'Reservations', exact: true});

    await expect(heading).toBeVisible();
    await spreadFingers(page, heading);
    await expect.poll(() => pageZoom(page)).toBeGreaterThan(1.5);
});

test('fingers that zoom or move the floor open no booking form for the table under them, a tap still does', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.getByRole('button', {name: 'Open Floor Map'}).click();
    await expect(floorPlan(page)).toBeVisible();

    const form = page.getByRole('dialog', {name: 'New Reservation'});
    const box = (await floorPlan(page).boundingBox())!;
    // The only table stands in the middle.
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const gestures = {
        'two fingers that hardly move': [[{x, y}, {x: x + 70, y}]],
        'a second finger that lands later': [[{x, y}], [{x, y}, {x: x + 70, y}]],
        'one finger that moves the floor': [[{x, y}], [{x: x + 25, y}], [{x: x + 50, y}]],
        'and back again': [[{x: x + 50, y}], [{x: x + 25, y}], [{x, y}]],
    };

    for (const [name, steps] of Object.entries(gestures)) {
        await moveFingers(page, steps);
        // The form would open at once.
        await page.waitForTimeout(400);
        await expect(form, name).toBeHidden();
    }

    await floorPlan(page).tap();
    await expect(form).toBeVisible();
});
