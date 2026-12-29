import {expect, fillInGuest, floorPlan, openTheTable, signIn, signInMember, test} from './restaurant';

/** Nobody reloads a page here. The limit is far below the half minute after which the app once asked for news. */
const AT_ONCE = {timeout: 5_000};

test('a table booked by one host shows up at once for a colleague', async ({page, secondDevice: other, restaurant}) => {
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/reservations/floor');
    await other.goto('/operations/reservations?mode=restaurant');
    await expect(other.getByText('No reservations found').first()).toBeVisible();

    await openTheTable(page);
    await fillInGuest(page.getByRole('dialog'), 'Ada');
    await page.getByRole('dialog').getByRole('button', {name: 'Create'}).click();
    await expect(page.getByText('Reservation created.')).toBeVisible();
    await expect(other.getByRole('row', {name: /Ada Guest.*Pending/})).toBeVisible(AT_ONCE);
});

test('a table added to the floor map shows up at once for a colleague when the plan is saved', async ({page, secondDevice: other, restaurant}) => {
    const columns = other.getByRole('group', {name: / schedule$/});

    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
    await other.goto('/operations/schedule');
    await expect(columns).toHaveCount(1);

    await page.goto(`/floor-maps/floors/${restaurant.floorId}/edit`);
    await expect(page.getByText('1 table', {exact: true})).toBeVisible();
    await page.getByRole('button', {name: 'Tables and Seating section'}).click();
    await page.getByRole('button', {name: 'Place Round table'}).dragTo(floorPlan(page), {targetPosition: {x: 150, y: 250}});
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    await expect(page.getByText('No unsaved changes')).toBeVisible();
    await expect(columns).toHaveCount(2, AT_ONCE);
});

test('a corrected guest name reaches every booking of that guest, and a colleague at once', async ({page, secondDevice: other, restaurant}) => {
    const guestId = 'ada-of-' + restaurant.floorId;

    await restaurant.book('Ada Gest', {guestId});
    await restaurant.book('Ada Gest', {guestId, startsIn: 3});
    await signIn(page, restaurant);
    await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
    await page.goto('/operations/reservations?mode=restaurant');
    await other.goto('/operations/reservations?mode=restaurant');
    await expect(other.getByRole('row', {name: /Ada Gest/})).toHaveCount(2);

    await page.getByRole('button', {name: 'Actions for Ada Gest'}).first().click();
    await page.getByRole('menuitem', {name: 'Edit'}).click();
    await page.getByRole('dialog').getByRole('textbox', {name: 'Last Name'}).fill('Guest');
    await page.getByRole('dialog').getByRole('button', {name: 'Save'}).click();
    await expect(other.getByRole('row', {name: /Ada Guest/})).toHaveCount(2, AT_ONCE);
    await expect(page.getByRole('row', {name: /Ada Guest/})).toHaveCount(2);
});
