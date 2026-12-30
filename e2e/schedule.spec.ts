import type {Locator, Page} from '@playwright/test';

import {clickTheTable, expect, fillInGuest, openTheTable, signIn, signInMember, test} from './restaurant';

const column = (page: Page, table: string) => page.getByRole('group', {name: `${table} schedule`});

test('a guest added in the scheduler waits there until somebody gives them a table', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/schedule');
    await expect(column(page, 'T1')).toBeVisible();
    await page.getByRole('button', {name: 'Add Reservation'}).click();
    const form = page.getByRole('dialog', {name: 'Add to Wait List'});

    await fillInGuest(form, 'Ada');
    await form.getByRole('spinbutton', {name: 'Guests'}).fill('3');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();
    await expect(column(page, 'T1').getByRole('button')).toHaveCount(0);

    await page.getByRole('button', {name: 'Assign reservations'}).click();
    await page.getByRole('dialog', {name: 'Assign reservations'}).getByRole('button', {name: /^Ada Guest - .* - 3 guests$/}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'Assign Table'}).getByRole('button', {name: 'Assign'}).click();
    await expect(page.getByText('Table assigned.')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({
        bookingType: 'service', serviceDate: restaurant.today, guestsCount: 3, status: 'confirmed', tableId: restaurant.tableId,
    })]);

    await page.goto('/operations/schedule');
    await expect(column(page, 'T1').getByRole('button', {name: /^Ada Guest, 3 guests/})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Assign reservations'})).toHaveCount(0);
});

test('the scheduler still knows who needs a table after another booking was freed in its form', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null});
    await signIn(page, restaurant);
    await page.goto('/operations/schedule');
    await page.getByRole('button', {name: 'Assign reservations'}).click();
    await page.getByRole('dialog', {name: 'Assign reservations'}).getByRole('button', {name: /^Wanda Waiting - /}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'Table T1'}).getByRole('button', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Reservation'});

    await form.getByRole('combobox', {name: 'Status'}).click();
    await page.getByRole('option', {name: 'Free'}).click();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByText('Reservation updated.')).toBeVisible();
    await expect(form).toBeHidden();

    const question = page.getByRole('dialog', {name: 'Assign Table'});

    await clickTheTable(page, question);
    await expect(question).toContainText('Wanda Waiting');
    await question.getByRole('button', {name: 'Assign'}).click();
    await expect(page.getByText('Table assigned.')).toBeVisible();
    await page.getByRole('button', {name: 'Back', exact: true}).click();
    await expect(column(page, 'T1').getByRole('button', {name: /^Wanda Waiting/})).toBeVisible();
});

test('every day of the scheduler shows its own bookings and totals', async ({page, restaurant}) => {
    await restaurant.addTable('T2');
    await restaurant.book('Ada Guest');
    await restaurant.book('Tom Tomorrow', {startsIn: 24, guestsCount: 4});
    await signIn(page, restaurant);
    await page.goto('/operations/schedule');
    await expect(column(page, 'T1').getByRole('button')).toHaveCount(1);
    await expect(column(page, 'T1').getByRole('button', {name: /Ada Guest/})).toBeVisible();
    await expect(column(page, 'T2').getByRole('button')).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Total Guests 2'})).toBeVisible();

    await page.getByRole('button', {name: 'Next period'}).click();
    await expect(column(page, 'T1').getByRole('button', {name: /Tom Tomorrow/})).toBeVisible();
    await expect(column(page, 'T1').getByRole('button')).toHaveCount(1);
    await expect(page.getByRole('button', {name: 'Total Guests 4'})).toBeVisible();

    await page.getByRole('button', {name: 'Today', exact: true}).click();
    await expect(column(page, 'T1').getByRole('button', {name: /Ada Guest/})).toBeVisible();
    await page.getByRole('textbox', {name: 'Search guest name...'}).fill('tom');
    await expect(page.getByText('0 matching reservations')).toBeVisible();
});

test('the hours of a short event fill the scheduler to the bottom', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Short set', startsIn: -0.5, lasts: 2});

    await restaurant.book('Eve Night', {eventId, startsIn: 0});
    await signIn(page, restaurant);
    await page.goto('/operations/schedule');
    await expect(column(page, 'T1').getByRole('button', {name: /Eve Night/})).toBeVisible();
    const bottomOf = async (part: Locator) => {
        const box = (await part.boundingBox())!;

        return box.y + box.height;
    };
    const emptySpace = async () => Math.abs(await bottomOf(page.getByRole('region', {name: 'Reservation schedule grid'})) - await bottomOf(column(page, 'T1')));

    await expect.poll(emptySpace).toBeLessThan(3);
    // It follows the window, here a tall screen.
    await page.setViewportSize({width: 1280, height: 1200});
    await expect.poll(emptySpace).toBeLessThan(3);
});

test('a reservation dragged to another table and time of an event is saved there', async ({page, restaurant}) => {
    const t2 = await restaurant.addTable('T2');
    const eventId = await restaurant.addEvent({name: 'Short set', startsIn: -0.5, lasts: 2});

    await restaurant.book('Eve Night', {eventId, startsIn: 0});
    await signIn(page, restaurant);
    await page.goto('/operations/schedule');
    const eve = (table: string) => column(page, table).getByRole('button', {name: /Eve Night/});

    await expect(eve('T1')).toBeVisible();
    const from = (await eve('T1').boundingBox())!;
    const target = (await column(page, 'T2').boundingBox())!;
    const halfAnHour = target.height / 4;

    await eve('T1').dragTo(column(page, 'T2'), {
        sourcePosition: {x: 30, y: halfAnHour / 2}, targetPosition: {x: 30, y: from.y - target.y + halfAnHour * 1.5},
    });
    await expect(page.getByText('Reservation updated.')).toBeVisible();
    await expect(eve('T2')).toBeVisible();
    await expect(eve('T1')).toHaveCount(0);

    const [event] = await restaurant.stored('events');
    const anHourIn = new Date(Date.parse(`${event!.startDate}Z`) + 3_600_000).toISOString().slice(11, 16);

    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({tableId: t2, time: anHourIn, status: 'confirmed'})]);
});
