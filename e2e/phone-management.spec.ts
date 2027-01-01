/** The work of an owner or a manager, done on a phone: everything is a card there, and nothing stands beside it. */
import {expect, fillInGuest, openTheTable, signInMember, test} from './restaurant';

test.use({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});

/** Somebody the owner trusts with the team and the floors. */
const DEPUTY = {custom: {permissions: {staff: 15, venues: 1, events: 15, floors: 15, tables: 15, reservations: 15, schedule: 15}, capabilities: {'analytics.view': true}}};

test('the scheduler of a phone lists who comes next and who needs a table, and gives them one', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {startsIn: 2});
    await restaurant.book('Carl Seated', {startsIn: -1, status: 'checked_in', tableId: await restaurant.addTable('T2')});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/schedule');
    const day = page.getByRole('region', {name: 'Reservations of the day'});

    await expect(day.getByRole('button', {name: /^Ada Guest, 2 guests/})).toBeVisible();
    await expect(day.getByRole('button', {name: /^Carl Seated/})).toHaveCount(0);
    await day.getByRole('button', {name: 'Show 1 seated or earlier'}).click();
    await expect(day.getByRole('button', {name: /^Carl Seated/})).toBeVisible();

    await page.getByRole('button', {name: 'Add Reservation'}).click();
    const form = page.getByRole('dialog', {name: 'Add to Wait List'});

    await fillInGuest(form, 'Wanda');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    await page.getByRole('button', {name: /^Needs a table/}).click();
    await page.getByRole('list', {name: 'Reservations without a table'}).getByRole('button', {name: /^Wanda Guest/}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
    await openTheTable(page);
    await expect(page.getByRole('dialog')).toBeVisible();
});

test('a reservation of the scheduler leads to its table on a phone, where it is changed, and the scheduler shows the change', async ({page, restaurant}) => {
    await restaurant.book('Ada Guest', {startsIn: 2});
    await signInMember(page, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/schedule');
    await page.getByRole('button', {name: /^Ada Guest, 2 guests/}).click();
    await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'View table on floor'}).click();
    await openTheTable(page);
    await page.getByRole('dialog', {name: 'Table T1'}).getByRole('button', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Reservation'});

    await form.getByRole('spinbutton', {name: 'Guests'}).fill('4');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await page.goto('/operations/schedule');
    await expect(page.getByRole('button', {name: /^Ada Guest, 4 guests/})).toBeVisible();
    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({guestsCount: 4, tableId: restaurant.tableId})]);
});

test('a colleague is turned off on a phone, and the back button closes the form instead of leaving the page', async ({page, restaurant}) => {
    const {id: noraId} = await restaurant.addMember({firstName: 'Nora', lastName: 'Newcomer', kind: 'hostess'});

    await signInMember(page, await restaurant.addMember(DEPUTY));
    await page.goto('/admin/staff');
    const form = page.getByRole('dialog', {name: 'Edit User'});
    const nora = page.getByRole('button', {name: 'Edit Nora Newcomer'});

    await nora.click();
    await expect(form).toBeVisible();
    await page.goBack();
    await expect(form).toBeHidden();
    await nora.click();
    await form.getByRole('switch', {name: 'Active'}).uncheck();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await page.reload();
    await expect(nora).toBeVisible();
    expect((await restaurant.stored('users')).find(({id}) => id === noraId)).toMatchObject({isActive: false});
});

test('an event is renamed on a phone, and the guests it has are still there', async ({page, restaurant}) => {
    const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});

    await restaurant.book('Eve Night', {eventId, startsIn: 24});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/operations/events');
    await page.getByRole('tab', {name: 'Upcoming'}).click();
    const card = page.getByTestId('event-card');

    await card.getByRole('button', {name: 'Event options'}).click();
    await page.getByRole('menuitem', {name: 'Edit'}).click();
    const form = page.getByRole('dialog', {name: 'Edit Event'});

    await form.getByRole('textbox', {name: 'Event Name'}).fill('Blues night');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    await expect(card).toContainText('Blues night');
    await page.goto(`/operations/reservations?eventId=${eventId}`);
    await expect(page.getByTestId('reservation-card')).toContainText('Eve Night');
});

test('the report follows the filters of a phone', async ({page, restaurant}) => {
    const jazz = await restaurant.addEvent({name: 'Jazz night'});
    const opera = await restaurant.addEvent({name: 'Opera night', startsIn: 48});

    await restaurant.book('Eve Night', {eventId: jazz});
    await restaurant.book('Gus Night', {eventId: opera, startsIn: 48, tableId: await restaurant.addTable('T2')});
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/analytics');
    const total = page.getByTestId('analytics-total-value');

    await expect(total).toHaveText('2');
    await page.getByRole('button', {name: /filters/i}).first().click();
    await page.getByRole('combobox', {name: 'Event'}).selectOption({label: 'Opera night'});
    await page.keyboard.press('Escape');
    await expect(total).toHaveText('1');
});

test('another floor is put in use on a phone, and the next booking is made there', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember(DEPUTY));
    await page.goto('/floor-maps');
    await page.getByRole('button', {name: 'Actions for Dining Room'}).click();
    await page.getByRole('menuitem', {name: 'Duplicate'}).click();
    await expect.poll(async () => (await restaurant.stored('floorMaps')).length).toBe(2);
    const copy = (await restaurant.stored('floorMaps')).find(({id}) => id !== restaurant.floorId)!;

    await page.getByRole('button', {name: `Actions for ${copy.name}`, exact: true}).click();
    await page.getByRole('menuitem', {name: 'Activate'}).click();
    await expect.poll(async () => (await restaurant.stored('floorMaps')).filter(({activeMap}) => activeMap).map(({id}) => id)).toEqual([copy.id]);

    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    const form = page.getByRole('dialog', {name: 'New Reservation'});

    await fillInGuest(form, 'Ada');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();
    const table = (await restaurant.stored('tables')).find(({floorMapId}) => floorMapId === copy.id)!;

    expect(await restaurant.stored('reservations')).toEqual([expect.objectContaining({tableId: table.id})]);
});
