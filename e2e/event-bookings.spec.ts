import type {Page} from '@playwright/test';

import {expect, fillInGuest, openTheTable, signIn, signInMember, test} from './restaurant';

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

test('the filters of an event floor find a guest, and the map can be used again as soon as they close', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Guest', {eventId, startsIn: 24});
    await signIn(page, restaurant);
    await page.goto(`/operations/events/${eventId}/floors/${restaurant.floorId}`);
    await page.getByRole('button', {name: 'Filters', exact: true}).click();
    const filters = page.getByRole('dialog', {name: 'Floor Filters'});
    const search = filters.getByPlaceholder('Search for guests...');

    await search.fill('nobody');
    await expect(filters.getByText('No table found')).toBeVisible();
    await search.fill('eve');
    await expect(filters.getByText('No table found')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(filters).toBeHidden();
    await openTheTable(page);
    await expect(page.getByRole('dialog')).toContainText('Eve Guest');
});

test('a hostess who opens the restaurant floor during an event never finds a table of its guests free', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: -1});

    await restaurant.book('Eve Guest', {eventId, startsIn: -1});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));

    // The floor, the event and its bookings arrive one after the other, and the first tap comes as soon as there is a floor.
    for (let visit = 0; visit < 3; visit += 1) {
        await page.goto('/operations/reservations/floor');
        await openTheTable(page);
        await expect(page.getByRole('dialog')).toContainText('Eve Guest');
        await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeHidden();
    }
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

test('a guest is added to the wait list of an event without a tag, and the next form starts empty', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await signIn(page, restaurant);
    await page.goto('/operations/reservations');
    await page.getByRole('button', {name: 'Event', exact: true}).click();
    const add = page.getByRole('button', {name: /add/i}).first();
    const form = page.getByRole('dialog', {name: 'Add to Wait List'});

    await add.click();
    await expect(form.getByRole('combobox', {name: 'Tag'})).toHaveText('No tag');
    await fillInGuest(form, 'Eve');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    const [saved] = await restaurant.stored('reservations');

    expect(saved).toMatchObject({eventId, status: 'waiting', guestName: {firstName: 'Eve'}});
    expect(saved?.['tag'] ?? null).toBeNull();

    // Never the guest of before: a quick tap on Create would book the wrong person.
    await add.click();
    await expect(form.getByRole('textbox', {name: 'First Name'})).toHaveValue('');
    await expect(form.getByRole('button', {name: 'Create'})).toBeDisabled();
});

test('a guest on the wait list of a later event is given a table on its floor', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Night', {eventId, startsIn: 24, status: 'waiting', tableId: null});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations');
    // The page starts with the guests of today, and the event is one tap away.
    await expect(page.getByRole('button', {name: /^Day to day/})).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('No restaurant reservations yet.')).toBeVisible();
    await page.getByRole('button', {name: 'Event', exact: true}).click();
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await page.getByRole('row', {name: /Eve Night/}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign reservation to a table'}).click();
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'Assign Table'})).toContainText('Assign Eve Night to table T1?');
    await page.getByRole('dialog', {name: 'Assign Table'}).getByRole('button', {name: 'Assign'}).click();
    await page.waitForURL('**/operations/reservations');
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({tableId: restaurant.tableId, status: 'confirmed'})]);
});

test('the restaurant can use a table until the guests of the event come, and not after that', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 1, lasts: 2});

    await restaurant.book('Eve Night', {eventId, startsIn: 1.5});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const table = page.getByRole('dialog', {name: 'Table T1'});

    await expect(table).toContainText('Jazz night');
    await table.getByRole('button', {name: 'Add reservation'}).click();
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await expect(form).toContainText('is booked for Jazz night from');
    await fillInGuest(form, 'Ada');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();

    // Ada has the table until Eve comes, and Eve has it until the venue closes. Nothing is left to book.
    await openTheTable(page);
    await expect(table.getByRole('heading', {level: 3})).toHaveText(['Ada Guest', 'Eve Night']);
    await expect(table.getByRole('button', {name: 'Add reservation'})).toHaveCount(0);
    const booked = async (forEvent: boolean) => (await restaurant.stored('reservations')).find((item) => Boolean(item.eventId) === forEvent)!;

    expect(((await booked(false)).endsAt.toMillis() - Date.now()) / 3_600_000).toBeCloseTo(1.5, 1);

    // Freeing the later card sends Eve to the waiting list of her event.
    await table.getByRole('button', {name: 'Free'}).last().click();
    await expect(page.getByText('Reservation moved to Waiting.')).toBeVisible();
    expect(await booked(true)).toMatchObject({status: 'waiting', tableId: null});
});
