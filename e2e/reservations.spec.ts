import type {Page} from '@playwright/test';

import {clickTheTable, expect, fillInGuest, openTheTable, signIn, test} from './restaurant';

const LIST = '/operations/reservations?mode=restaurant';
const row = (page: Page, guest: string) => page.getByRole('row', {name: new RegExp(guest)});

test('a booking is changed and then deleted, and the table is free again', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: 'Actions for Ada Guest'}).click();
    await page.getByRole('menuitem', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Reservation'});

    await expect(form.getByRole('button', {name: 'Save'})).toBeDisabled();
    await form.getByRole('spinbutton', {name: 'Guests'}).fill('5');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form.getByRole('alert')).toContainText('The selected table cannot accommodate this party.');
    await form.getByRole('spinbutton', {name: 'Guests'}).fill('4');
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Lovelace');
    await form.getByRole('textbox', {name: 'Notes'}).fill('Window seat');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await expect(row(page, 'Ada Lovelace')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({guestsCount: 4, notes: 'Window seat', tableId: restaurant.tableId})]);

    await page.getByRole('button', {name: 'Actions for Ada Lovelace'}).click();
    await page.getByRole('menuitem', {name: 'Delete'}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Delete'}).click();
    await expect(row(page, 'Ada Lovelace')).toHaveCount(0);
    await expect.poll(async () => restaurant.stored('reservations')).toEqual([]);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeVisible();
});

test('the cards, the search and the date each show the right guests', async ({page, restaurant}) => {
    const second = await restaurant.addTable('T2');

    await restaurant.book('Ada Guest');
    await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null, phoneNumber: '+43 660 7654321'});
    await restaurant.book('Carl Seated', {status: 'checked_in', tableId: second});
    await restaurant.book('Tom Tomorrow', {startsIn: 24});
    await signIn(page, restaurant);
    await page.goto(LIST);
    const guests = page.getByRole('row').filter({has: page.getByRole('button', {name: /^Actions for/})});

    for (const [card, guest] of [['1 Pending', 'Ada Guest'], ['1 Waiting', 'Wanda Waiting'], ['1 CHECKED', 'Carl Seated']] as const) {
        await page.getByRole('button', {name: card}).click();
        await expect(guests).toHaveCount(1);
        await expect(guests).toContainText(guest);
    }
    await page.getByRole('button', {name: '3 Total'}).click();
    await expect(guests).toHaveCount(3);

    // A guest who calls is found whatever card is open, also by phone number.
    await page.getByRole('button', {name: '1 Pending'}).click();
    await page.getByRole('textbox', {name: 'Search reservations...'}).fill('7654321');
    await expect(guests).toHaveCount(1);
    await expect(guests).toContainText('Wanda Waiting');
    await page.getByRole('textbox', {name: 'Search reservations...'}).clear();

    await page.getByRole('button', {name: 'Next work day'}).click();
    await expect(guests).toHaveCount(1);
    await expect(guests).toContainText('Tom Tomorrow');

    await page.getByRole('button', {name: /^Choose date/}).click();
    await page.getByRole('gridcell', {name: '15', exact: true}).click();
    await expect(page.getByRole('group', {name: 'Work date'})).toContainText(/15\/\d\d\/\d{4}/);
});

test('every booking names who took it, and a team member who took none is not even asked for', async ({page, restaurant}) => {
    const [mia, , gone] = [await restaurant.addMember({kind: 'hostess'}), await restaurant.addMember({firstName: 'Nora', lastName: 'Notasked'}), {id: 'left-long-ago'}];
    const people: string[] = [];

    await restaurant.book('Ada Guest', {takenBy: mia.id});
    await restaurant.book('Ben Guest', {status: 'waiting', tableId: null});
    await restaurant.book('Carl Guest', {status: 'waiting', tableId: null, takenBy: gone.id});
    await signIn(page, restaurant);
    page.on('request', (request) => people.push(...decodeURIComponent(request.postData() ?? '').split('"addTarget"').filter((question) => question.includes('"collectionId":"users"'))));
    await page.goto(LIST);
    await page.getByRole('button', {name: '3 Total'}).click();
    await expect(row(page, 'Ada Guest')).toContainText('Mia Member');
    await expect(row(page, 'Ben Guest')).toContainText('Olga Owner');
    // Whoever left the team has no name any more. The booking stays.
    await expect(row(page, 'Carl Guest')).toContainText('—');

    await row(page, 'Ada Guest').click();
    await expect(page.getByRole('dialog', {name: 'Reservation Details'})).toContainText('Mia Member');
    expect(people.length).toBeGreaterThan(0);
    for (const question of people) expect(question).toContain(mia.id);
});

test('right after a page load a booking can be given to anybody of the team', async ({page, restaurant}) => {
    await restaurant.addMember({firstName: 'Nora', lastName: 'Newcomer'});
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: 'Add Reservation'}).first().click();
    const form = page.getByRole('dialog');

    await fillInGuest(form, 'Gina');
    await form.getByRole('combobox', {name: 'Reserved by'}).click();
    await page.getByRole('option', {name: 'Nora Newcomer'}).click();
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toHaveCount(0);
    await page.getByRole('button', {name: '1 Total'}).click();
    await expect(row(page, 'Gina Guest')).toContainText('Nora Newcomer');
});

test('a table that its guests have left can be given to the next ones', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'Table T1'}).getByRole('button', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Reservation'});

    await form.getByRole('combobox', {name: 'Status'}).click();
    await page.getByRole('option', {name: 'Free'}).click();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByText('Reservation updated.')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({status: 'completed', tableId: null})]);
    await expect(page.getByText(/unavailable, or you do not have permission/)).toHaveCount(0);
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'New Reservation'})).toBeVisible();
});

test('a waiting party is not given a table that is too small for it', async ({page, restaurant}) => {
    await restaurant.book('Paul Party', {status: 'waiting', tableId: null, guestsCount: 6});
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await row(page, 'Paul Party').click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await clickTheTable(page, page.getByText('This table cannot accommodate the selected party.'));
    await expect(page.getByRole('dialog', {name: 'Assign Table'})).toHaveCount(0);
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({status: 'waiting', tableId: null})]);
});

test('a reserved table shows who booked it, and can be freed for the guests who wait', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null});
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await row(page, 'Wanda Waiting').click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await openTheTable(page);
    const table = page.getByRole('dialog', {name: 'Table T1'});

    await expect(table).toContainText('Ada Guest');
    await expect(table).toContainText(/This table is taken at \d\d:\d\d\. Choose another table or free this one\./);
    await table.getByRole('button', {name: 'Free'}).click();
    await expect(page.getByText('Reservation moved to Waiting.')).toBeVisible();
    await expect(table).toBeHidden();

    const question = page.getByRole('dialog', {name: 'Assign Table'});

    await clickTheTable(page, question);
    await expect(question).toContainText('Wanda Waiting');
    await question.getByRole('button', {name: 'Assign'}).click();
    await expect(page.getByText('Table assigned.')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual(expect.arrayContaining([
        expect.objectContaining({guestName: {firstName: 'Ada', lastName: 'Guest'}, status: 'waiting', tableId: null}),
        expect.objectContaining({guestName: {firstName: 'Wanda', lastName: 'Waiting'}, status: 'confirmed', tableId: restaurant.tableId}),
    ]));

    // Back leads to the list, not to an assignment that is done.
    await page.goBack();
    await expect(page).toHaveURL(/\/operations\/reservations(\?|$)/);
});

test('one table takes several reservations a day, each checked in or freed from its own card', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest');
    await restaurant.book('Bob Later', {startsIn: 3});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const table = page.getByRole('dialog', {name: 'Table T1'});

    await expect(table.getByRole('heading', {level: 3})).toHaveText(['Ada Guest', 'Bob Later']);
    await table.getByRole('button', {name: 'Add reservation'}).click();
    // The next free time is after Ada, and lasts until Bob comes.
    await fillInGuest(page.getByRole('dialog', {name: 'New Reservation'}), 'Cleo');
    await page.getByRole('dialog', {name: 'New Reservation'}).getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();

    await openTheTable(page);
    await expect(table.getByRole('heading', {level: 3})).toHaveText(['Ada Guest', 'Cleo Guest', 'Bob Later']);
    await table.getByRole('button', {name: 'Check'}).first().click();
    await expect(page.getByText('Reservation checked in.')).toBeVisible();
    await openTheTable(page);
    await expect(table.getByRole('button', {name: 'Check'})).toHaveCount(2);
    await table.getByRole('button', {name: 'Free'}).last().click();
    await expect(page.getByText('Reservation moved to Waiting.')).toBeVisible();
    await openTheTable(page);
    await expect(table.getByRole('heading', {level: 3})).toHaveText(['Ada Guest', 'Cleo Guest']);

    // Free keeps a reservation under Waiting; Delete removes it for good.
    await table.getByRole('button', {name: 'Edit'}).last().click();
    await page.getByRole('dialog', {name: 'Edit Reservation'}).getByRole('button', {name: 'Delete'}).click();
    await page.getByRole('dialog', {name: 'Delete Reservation?'}).getByRole('button', {name: 'Delete'}).click();
    await expect.poll(async () => (await restaurant.stored('reservations')).map(({status}) => status).sort()).toEqual(['checked_in', 'waiting']);

    await page.goto(LIST);
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await row(page, 'Bob Later').click();
    await expect(page.getByRole('dialog', {name: 'Reservation Details'})).toContainText('Waiting');
});

test('the last guests of the day are booked until closing time and not longer', async ({page, restaurant}) => {
    // The venue closes at 23:00, less than two hours after the new guests come.
    await restaurant.book('Ada Guest', {startsIn: 7, lasts: 2});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await page.getByRole('button', {name: 'Add reservation'}).click();
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Zika');
    await form.getByRole('group', {name: 'Starts'}).getByRole('button', {name: /choose time/i}).click();
    await page.getByRole('option', {name: '22 hours'}).click();
    await expect(page.getByRole('option')).toHaveCount(0);
    await form.getByRole('group', {name: 'Ends'}).getByRole('button', {name: /choose time/i}).click();
    await expect(page.getByRole('option', {name: '23 hours'})).toBeEnabled();
    await expect(page.getByRole('option', {name: /^0 hours$/})).toBeDisabled();
    await page.getByRole('option', {name: '23 hours'}).click();
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();
    const stays = (await restaurant.stored('reservations')).map(({endsAt}) => (endsAt as {toMillis: () => number}).toMillis());

    // Noon at the venue is this hour, so closing time is a full hour, eleven hours after it.
    expect(Math.max(...stays)).toBe(Math.floor(Date.now() / 3_600_000) * 3_600_000 + 11 * 3_600_000);
});

test('only guests who can still be expected are offered for a table', async ({page, restaurant}) => {
    await restaurant.book('Nora Noshow', {status: 'pending', tableId: null, startsIn: -1.1, lasts: 3});
    await restaurant.book('Lara Late', {status: 'pending', tableId: null, startsIn: -0.75, lasts: 3});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await form.getByRole('switch', {name: /Add scheduled reservation/}).click();
    await form.getByRole('combobox', {name: /Guest name/}).click();
    await expect(page.getByRole('option')).toHaveCount(1);
    await expect(page.getByRole('option')).toContainText('Lara Late');
});

test('guests who do not come within an hour lose their table and are found under Waiting', async ({page, restaurant}) => {
    await restaurant.book('Nora Late', {startsIn: -1.1, createdIn: -5});
    await signIn(page, restaurant);
    await page.goto(LIST);
    await page.getByRole('button', {name: '1 Waiting'}).click();
    await expect(row(page, 'Nora Late')).toContainText('Waiting');

    // She comes after all and gets the table from now on.
    await row(page, 'Nora Late').click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'Assign Table'}).getByRole('button', {name: 'Assign'}).click();
    await expect(page.getByText('Table assigned.')).toBeVisible();
    await page.reload();
    await openTheTable(page);
    await expect(page.getByRole('dialog', {name: 'Table T1'})).toContainText('Nora Late');
});
