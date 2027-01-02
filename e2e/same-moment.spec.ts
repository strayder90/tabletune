/** People who do something in the very same moment, or whose ground changes while a form is open. */
import type {Page} from '@playwright/test';

import {expect, fillInGuest, openMenu, openTheTable, signIn, signInMember, test, type Restaurant} from './restaurant';

const LIST = '/operations/reservations?mode=restaurant';
const newBooking = (page: Page) => page.getByRole('dialog', {name: 'New Reservation'});
const editForm = (page: Page) => page.getByRole('dialog', {name: 'Edit Reservation'});
const row = (page: Page, guest: string) => page.getByRole('row', {name: new RegExp(guest)});

async function choose(page: Page, guest: string, action: 'Edit' | 'Delete'): Promise<void> {
    await page.getByRole('button', {name: `Actions for ${guest}`}).click();
    await page.getByRole('menuitem', {name: action}).click();
}

test('two hosts who press Create in the same moment make one booking, and the other one is told why', async ({page, secondDevice: other, restaurant}) => {
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));

    for (const [device, guest] of [[page, 'Ada'], [other, 'Bob']] as const) {
        await device.goto('/operations/reservations/floor');
        await openTheTable(device);
        await fillInGuest(newBooking(device), guest);
    }
    await Promise.all([page, other].map((device) => newBooking(device).getByRole('button', {name: 'Create'}).click()));

    const told = (device: Page) => newBooking(device).getByRole('alert').filter({hasText: 'already reserved'});
    const saved = (device: Page) => device.getByText('Reservation created.');

    await expect(saved(page).or(told(page))).toBeVisible();
    await expect(saved(other).or(told(other))).toBeVisible();
    expect(await told(page).count() + await told(other).count()).toBe(1);

    const bookings = await restaurant.stored('reservations');
    const loser = await told(page).count() ? page : other;

    expect(bookings).toEqual([expect.objectContaining({tableId: restaurant.tableId, guestName: {firstName: loser === page ? 'Bob' : 'Ada', lastName: 'Guest'}})]);
    // What they typed is still there, for another table.
    await expect(newBooking(loser).getByRole('textbox', {name: 'First Name'})).toHaveValue(loser === page ? 'Ada' : 'Bob');
});

test('a form that is open on a booking closes when a colleague deletes it, and nothing can bring the booking back', async ({page, secondDevice: other, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({custom: {permissions: {reservations: 15}}}));
    await page.goto(LIST);
    await other.goto(LIST);
    await choose(page, 'Ada Guest', 'Edit');
    await editForm(page).getByRole('textbox', {name: 'Notes'}).fill('Window seat');

    await choose(other, 'Ada Guest', 'Delete');
    await other.getByRole('dialog').getByRole('button', {name: 'Delete'}).click();
    await expect.poll(() => restaurant.stored('reservations')).toEqual([]);

    // There is nothing left to save, so the form closes by itself.
    await expect(editForm(page)).toHaveCount(0);
    await expect(page.getByText('No reservations found')).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([]);
});

/** Two people have the same booking open. One gives it four guests and saves; the other one has only typed a note so far. */
async function changeTogether(page: Page, other: Page, restaurant: Restaurant): Promise<void> {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
    await page.goto(LIST);
    await other.goto(LIST);
    await choose(page, 'Ada Guest', 'Edit');
    await editForm(page).getByRole('textbox', {name: 'Notes'}).fill('Window seat');

    await choose(other, 'Ada Guest', 'Edit');
    await editForm(other).getByRole('spinbutton', {name: 'Guests'}).fill('4');
    await editForm(other).getByRole('button', {name: 'Save'}).click();
    await expect(editForm(other)).toBeHidden();
    // The list behind the form has heard of it.
    await expect(page.locator('tr', {hasText: 'Ada Guest'})).toContainText('4');
}

test('what somebody types stays in the form while a colleague changes the same booking', async ({page, secondDevice: other, restaurant}) => {
    await changeTogether(page, other, restaurant);
    await expect(editForm(page).getByRole('textbox', {name: 'Notes'})).toHaveValue('Window seat');
    await editForm(page).getByRole('button', {name: 'Save'}).click();
    await expect(editForm(page)).toBeHidden();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({notes: 'Window seat'})]);
});

test('saving a note does not undo the number of guests that a colleague changed meanwhile', async ({page, secondDevice: other, restaurant}) => {
    await changeTogether(page, other, restaurant);
    await editForm(page).getByRole('button', {name: 'Save'}).click();
    await expect(editForm(page)).toBeHidden();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({notes: 'Window seat', guestsCount: 4})]);
});

/** The colleague has saved four guests, and here three were entered. */
async function decideForThree(page: Page, restaurant: Restaurant): Promise<void> {
    await editForm(page).getByRole('button', {name: 'Save'}).click();
    await expect(editForm(page).getByRole('alert')).toContainText('A colleague changed the number of guests to 4. Save again to use your version instead.');
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({guestsCount: 4})]);
    await expect(editForm(page).getByRole('spinbutton', {name: 'Guests'})).toHaveValue('3');

    await editForm(page).getByRole('button', {name: 'Save'}).click();
    await expect(editForm(page)).toBeHidden();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({guestsCount: 3, tableId: restaurant.tableId})]);
}

test('when both changed the number of guests, the second one is asked before it is replaced', async ({page, secondDevice: other, restaurant}) => {
    await changeTogether(page, other, restaurant);
    await editForm(page).getByRole('spinbutton', {name: 'Guests'}).fill('3');
    await decideForThree(page, restaurant);
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({notes: 'Window seat'})]);
});

test('the form on the floor plan keeps the changes of a colleague too, and asks about the same field', async ({page, secondDevice: other, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Night', {eventId, startsIn: 24});
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));

    for (const device of [page, other]) {
        await device.goto(`/operations/events/${eventId}/floors/${restaurant.floorId}`);
        await openTheTable(device);
        await device.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Edit reservation'}).click();
    }
    await editForm(page).getByRole('spinbutton', {name: 'Guests'}).fill('3');
    await editForm(other).getByRole('textbox', {name: 'Notes'}).fill('Window seat');
    await editForm(other).getByRole('spinbutton', {name: 'Guests'}).fill('4');
    await editForm(other).getByRole('button', {name: 'Save'}).click();
    await expect(editForm(other)).toBeHidden();
    // What nobody touched here follows the colleague at once.
    await expect(editForm(page).getByRole('textbox', {name: 'Notes'})).toHaveValue('Window seat');

    await decideForThree(page, restaurant);
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({notes: 'Window seat'})]);
});

test('two people who activate a floor in the same moment leave exactly one in use', async ({page, secondDevice: other, restaurant}) => {
    const inUse = async () => (await restaurant.stored('floorMaps')).filter(({activeMap}) => activeMap).map(({name}) => name);
    const activate = async (device: Page, floor: string) => {
        await device.getByRole('button', {name: `Actions for ${floor}`, exact: true}).click();

        return device.getByRole('menuitem', {name: 'Activate'});
    };

    await signIn(page, restaurant);
    await signIn(other, restaurant);
    await page.goto('/floor-maps');

    for (const name of ['Terrace', 'Cellar']) {
        await page.getByRole('button', {name: 'Add Floor'}).click();
        const form = page.getByRole('dialog', {name: 'New Floor Map'});

        await form.getByRole('textbox', {name: 'Name', exact: true}).fill(name);
        await form.getByRole('button', {name: 'Create'}).click();
        await expect(form).toBeHidden();
    }
    await other.goto('/floor-maps');

    // The same floor: the second press must not switch it off again.
    const same = [await activate(page, 'Terrace'), await activate(other, 'Terrace')];

    await Promise.all(same.map((button) => button.click()));
    for (const device of [page, other]) await expect(device.getByText('Floor map status updated')).toBeVisible();
    expect(await inUse()).toEqual(['Terrace']);

    for (const device of [page, other]) {
        await device.reload();
        await expect(device.getByRole('row', {name: /Terrace Active/})).toBeVisible();
    }
    const different = [await activate(page, 'Cellar'), await activate(other, 'Dining Room')];

    await Promise.all(different.map((button) => button.click()));
    for (const device of [page, other]) await expect(device.getByText('Floor map status updated')).toBeVisible();
    expect(await inUse()).toHaveLength(1);
    expect(await inUse()).not.toContain('Terrace');
});

test('an open menu still does what it says after a colleague put the same floor in use', async ({page, secondDevice: other, restaurant}) => {
    await signIn(page, restaurant);
    await signIn(other, restaurant);

    for (const device of [page, other]) {
        await device.goto('/floor-maps');
        await device.getByRole('button', {name: 'Actions for Dining Room', exact: true}).click();
    }
    await page.getByRole('menuitem', {name: 'Deactivate'}).click();
    await expect(page.getByText('Floor map status updated')).toBeVisible();
    // The list behind the menu follows the colleague.
    await expect(other.getByRole('row', {name: /Dining Room Inactive/, includeHidden: true})).toBeVisible();
    await other.getByRole('menuitem', {name: 'Deactivate'}).click();
    await expect(other.getByText('Floor map status updated')).toBeVisible();
    expect(await restaurant.stored('floorMaps')).toEqual([expect.objectContaining({activeMap: false})]);
});

test('a booking after the right was taken away stores nothing, and the person is told', async ({page, secondDevice: owner, restaurant}) => {
    const hostess = await restaurant.addMember({kind: 'hostess'});

    await signInMember(page, hostess);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await fillInGuest(newBooking(page), 'Ada');

    await signIn(owner, restaurant);
    await owner.goto(`/admin/staff/${hostess.id}/edit`);
    const person = owner.getByRole('dialog', {name: 'Edit User'});

    await person.getByRole('switch', {name: 'Active'}).uncheck();
    await person.getByRole('button', {name: 'Save'}).click();
    await expect(person).toBeHidden();

    const create = newBooking(page).getByRole('button', {name: 'Create'});
    const told = page.getByText('You don’t have access').first();

    // Either the save is refused, or the page hears of it first and takes the form away, even while somebody presses the button.
    await expect(create.or(told).first()).toBeVisible();

    if (await create.isVisible()) await create.click({timeout: 5_000}).catch(() => undefined);
    await expect(told).toBeVisible();
    await expect(page.getByText('Reservation created.')).toHaveCount(0);
    expect(await restaurant.stored('reservations')).toEqual([]);
    expect(await restaurant.stored('guestProfiles')).toEqual([]);
});

test('a guest who calls again is found by the phone number, and is not written down twice', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {phoneNumber: '+43 660 1234567', startsIn: 5});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await page.getByRole('button', {name: 'Add reservation'}).click();
    await fillInGuest(newBooking(page), 'Ada');
    await newBooking(page).getByRole('textbox', {name: /phone/i}).fill('+43 660 1234567');
    await newBooking(page).getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();

    const guests = await restaurant.stored('guestProfiles');

    expect(guests).toHaveLength(1);
    expect((await restaurant.stored('reservations')).map(({guestId}) => guestId)).toEqual([guests[0]!.id, guests[0]!.id]);
});

test('whoever logs out in one tab is logged out in the other one too', async ({page, context, restaurant}) => {
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    const tab = await context.newPage();

    // The login of the first tab counts here as well.
    await tab.goto(LIST);
    await expect(row(tab, 'Ada Guest')).toBeVisible();
    await openMenu(page);
    await page.getByRole('button', {name: 'Log Out'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
    await expect(tab.getByRole('button', {name: 'Log In'})).toBeVisible();
    await expect(tab.getByText('Ada Guest')).toHaveCount(0);
});

test('an event that the owner calls off leaves the list of a hostess at once, and its guests are kept', async ({page, secondDevice: other, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Night', {eventId, startsIn: 24});
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
    await other.goto('/operations/events');
    await other.getByRole('tab', {name: 'Upcoming'}).click();
    await expect(other.getByTestId('event-card').filter({hasText: 'Jazz night'})).toContainText('Confirmed');

    await page.goto(`/operations/events/${eventId}/edit`);
    const form = page.getByRole('dialog', {name: 'Edit Event'});

    await form.getByRole('combobox', {name: 'Event Status'}).click();
    await page.getByRole('option', {name: 'Cancelled'}).click();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await expect(other.getByTestId('event-card').filter({hasText: 'Confirmed'})).toHaveCount(0);
    expect(await restaurant.stored('events')).toEqual([expect.objectContaining({status: 'cancelled'})]);
    expect(await restaurant.stored('reservations')).toHaveLength(1);
});
