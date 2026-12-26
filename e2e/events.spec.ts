import type {Locator, Page} from '@playwright/test';

import {expect, signIn, signInMember, test, type Restaurant} from './restaurant';

const events = async ({stored}: Restaurant) => (await stored('events')).map(({name}) => name);
const eventCard = (page: Page, name: string) => page.getByTestId('event-card').filter({hasText: name});

/** The time field has an hour and a minute part, and moves on by itself. */
async function setStart(form: Locator, digits: string): Promise<void> {
    await form.getByRole('group', {name: 'Starts'}).getByRole('spinbutton').first().click();
    await form.page().keyboard.type(digits);
}

async function openTab(page: Page, tab: 'Active' | 'Upcoming' | 'Past'): Promise<void> {
    await page.goto('/operations/events');
    await page.getByRole('tab', {name: tab}).click();
}

async function chooseAction(page: Page, name: string, action: string): Promise<void> {
    await eventCard(page, name).getByRole('button', {name: 'Event options'}).click();
    await page.getByRole('menuitem', {name: action}).click();
}

test('a new event is made on the floor in use and can be booked right away', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await openTab(page, 'Upcoming');
    await page.getByRole('button', {name: 'Add Event'}).click();
    const form = page.getByRole('dialog', {name: 'Create New Event'});

    await expect(form.getByRole('combobox', {name: 'Select floor map'})).toHaveText('Dining Room');
    await expect(form.getByRole('button', {name: 'Create'})).toBeDisabled();
    await expect(form).toContainText('Open from 08:00 to 23:00.');
    await form.getByRole('textbox', {name: 'Event Name'}).fill('Swing night');
    await setStart(form, '0700');
    await form.getByRole('spinbutton', {name: 'Entry Price'}).fill('12.50');
    await form.getByRole('combobox', {name: 'Event Status'}).click();
    await page.getByRole('option', {name: 'Confirmed'}).click();
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toContainText('The venue opens at 08:00.');
    await setStart(form, '2000');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    await expect(eventCard(page, 'Swing night')).toContainText('Confirmed');

    const [event] = await restaurant.stored('events');

    expect(event).toMatchObject({name: 'Swing night', status: 'confirmed', entryPrice: 12.5, venueId: restaurant.venueId, organizationId: restaurant.organizationId,
        floorMapSnapshotId: restaurant.floorId, startDate: `${restaurant.today}T20:00:00`, endDate: `${restaurant.today}T23:00:00`});
    await page.goto(`/operations/tables/events/${event!.id}/manage`);
    await expect(page.getByTestId('table-count-available')).toContainText('1');
});

test('events stand under the tab of their time, and the search looks within it', async ({page, restaurant}) => {
    await restaurant.addEvent({name: 'Running party', startsIn: -1});
    await restaurant.addEvent({name: 'Next jazz', startsIn: 24});
    await restaurant.addEvent({name: 'Next opera', startsIn: 48});
    await restaurant.addEvent({name: 'Last gala', startsIn: -48});
    await signIn(page, restaurant);
    const names = page.getByTestId('event-card');

    await openTab(page, 'Active');
    await expect(names).toHaveCount(1);
    await expect(names).toContainText('Running party');
    await openTab(page, 'Past');
    await expect(names).toHaveCount(1);
    await expect(names).toContainText('Last gala');
    await openTab(page, 'Upcoming');
    await expect(names).toHaveCount(2);
    await page.getByRole('textbox', {name: 'Search events...'}).fill('oper');
    await expect(names).toHaveCount(1);
    await expect(names).toContainText('Next opera');
    await page.getByRole('textbox', {name: 'Search events...'}).fill('running');
    await expect(page.getByText('No events found')).toBeVisible();
});

test('deleting an event deletes its bookings and leaves the ones of the restaurant', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Night', {eventId, startsIn: 24});
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await openTab(page, 'Upcoming');
    await chooseAction(page, 'Jazz night', 'Delete');
    const question = page.getByRole('dialog', {name: 'Delete Event?'});

    await expect(question).toContainText('All its reservations will be deleted too');
    await question.getByRole('button', {name: 'Cancel'}).click();
    expect(await events(restaurant)).toEqual(['Jazz night']);

    await chooseAction(page, 'Jazz night', 'Delete');
    await question.getByRole('button', {name: 'Delete'}).click();
    await expect(eventCard(page, 'Jazz night')).toHaveCount(0);
    await expect.poll(() => events(restaurant)).toEqual([]);
    expect((await restaurant.stored('reservations')).map(({bookingType}) => bookingType)).toEqual(['service']);
});

test('a manager can change an event but is not offered to delete it', async ({page, restaurant}) => {
    await restaurant.addEvent({name: 'Jazz night', startsIn: 24});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await openTab(page, 'Upcoming');
    await eventCard(page, 'Jazz night').getByRole('button', {name: 'Event options'}).click();
    await expect(page.getByRole('menuitem')).toHaveText(['Edit']);
    await page.getByRole('menuitem', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Event'});

    await expect(form.getByRole('button', {name: 'Save'})).toBeDisabled();
    await form.getByRole('textbox', {name: 'Event Name'}).fill('Blues night');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await expect(eventCard(page, 'Blues night')).toBeVisible();
    expect(await events(restaurant)).toEqual(['Blues night']);
});

test('a hostess never sees a draft, also not by its address', async ({page, restaurant}) => {
    const draft = await restaurant.addEvent({name: 'Secret party', status: 'draft', startsIn: 24});

    await restaurant.addEvent({name: 'Jazz night', startsIn: 24});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await openTab(page, 'Upcoming');
    await expect(eventCard(page, 'Jazz night')).toBeVisible();
    await expect(page.getByRole('tab', {name: 'Past'})).toHaveCount(0);
    await expect(page.getByText('Secret party')).toHaveCount(0);
    await page.goto(`/operations/events/${draft}/floors/${restaurant.floorId}`);
    await page.waitForURL('**/operations/events');
    await expect(page.getByText('Secret party')).toHaveCount(0);
});

test('an event uses the room as it is now, so a table added later can be booked for it too', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night'});

    await signIn(page, restaurant);
    await page.goto(`/operations/tables/events/${eventId}/manage`);
    await expect(page.getByTestId('table-count-total')).toContainText('1');
    await restaurant.addTable('T2');
    await page.reload();
    await expect(page.getByTestId('table-count-total')).toContainText('2');
    await expect(page.getByTestId('table-count-available')).toContainText('2');
});

test('the overview and the scheduler offer the event beside the day to day only on the day of the event', async ({page, restaurant}) => {
    const eventButton = page.getByRole('button', {name: 'Event', exact: true});

    await restaurant.addEvent({name: 'Tomorrow jazz', startsIn: 24});
    await signIn(page, restaurant);

    // Each page has loaded once it shows its day-to-day half.
    for (const [path, dayToDay] of [
        ['/operations/schedule', page.getByRole('group', {name: / schedule$/})],
        ['/dashboard', page.getByTestId('restaurant-dashboard')],
    ] as const) {
        await page.goto(path);
        await expect(dayToDay, path).toBeVisible();
        await expect(eventButton, path).toHaveCount(0);
    }

    // A colleague confirms an event for tonight.
    await restaurant.addEvent({name: 'Tonight opera', startsIn: 3});
    await eventButton.click();
    await expect(page.getByTestId('restaurant-dashboard')).toHaveCount(0);
    const date = new Date(`${restaurant.today}T12:00:00Z`).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'});

    await expect(page.getByTestId('dashboard-header-row').getByText(`Tonight opera${date}`)).toBeVisible();
    await page.goto('/operations/schedule');
    await expect(eventButton).toBeVisible();
});

test('when tonight is cancelled only the reservations page goes on to the next event', async ({page, restaurant}) => {
    const eventButton = page.getByRole('button', {name: 'Event', exact: true});
    const nextEvent = await restaurant.addEvent({name: 'Tomorrow jazz', startsIn: 24});

    await restaurant.addEvent({name: 'Tonight opera', startsIn: 3, status: 'cancelled'});
    await restaurant.book('Eve Night', {eventId: nextEvent, startsIn: 24});
    await signIn(page, restaurant);

    for (const path of ['/dashboard', '/operations/schedule']) {
        await page.goto(path);
        await expect(eventButton, path).toBeDisabled();
        await expect(page.getByRole('button', {name: /^Day to day/}), path).toHaveAttribute('aria-pressed', 'true');
    }

    await page.goto('/operations/reservations');
    await eventButton.click();
    await expect(page.getByRole('row', {name: /Eve Night/})).toBeVisible();
});
