import {arriveAtWork, expect, signIn, signInMember, test} from './restaurant';

test('nothing of another customer opens, not even with the exact address', async ({page, restaurant, competitor}) => {
    const eventId = await competitor.addEvent({name: 'Rival party'});
    const reservationId = await competitor.book('Bob Rival');
    const member = await competitor.addMember({firstName: 'Rita', lastName: 'Rival'});

    await signIn(page, restaurant);

    // Every address ends in an answer: a list with only the owner's own entries, or a refusal.
    for (const [path, answer] of [
        [`/venues/${competitor.venueId}/edit`, 'Showing 1 of 1 venue'],
        [`/floor-maps/${competitor.floorId}/edit`, 'Showing 1 of 1 floor map'],
        [`/floor-maps/floors/${competitor.floorId}/edit`, 'Failed to load floor plan'],
        [`/operations/events/${eventId}/edit`, 'Could not load this event'],
        [`/operations/events/${eventId}/floors/${competitor.floorId}`, 'Could not load this event'],
        [`/operations/tables/events/${eventId}/manage`, 'Could not load this event'],
        [`/operations/reservations/${reservationId}/details?mode=restaurant`, 'No reservations found'],
        [`/operations/reservations/${reservationId}/edit?mode=restaurant`, 'No reservations found'],
        [`/operations/reservations/assign/${reservationId}`, 'No reservations found'],
        [`/operations/reservations/floor/${competitor.floorId}/tables/${competitor.tableId}/details`, 'Unable to load the restaurant floor.'],
        [`/admin/staff/${member.id}/details`, 'Olga Owner'],
        [`/admin/staff/${member.id}/edit`, 'Olga Owner'],
    ] as const) {
        await page.goto(path);
        await expect(page.getByText(answer), path).toBeVisible();
        await expect(page.getByText(/Rival/), path).toHaveCount(0);
        await expect(page.getByRole('dialog', {name: /Edit|Details/}), path).toHaveCount(0);
    }
});

test('the lists of two customers with the same names never mix', async ({page, restaurant, competitor}) => {
    await restaurant.book('Ada Guest');
    await restaurant.addEvent({name: 'Our night', startsIn: 24});
    await competitor.book('Bob Rival');
    await competitor.addEvent({name: 'Rival night', startsIn: 24});
    await competitor.addMember({firstName: 'Rita', lastName: 'Rival'});
    await signIn(page, restaurant);

    await page.goto('/venues');
    await expect(page.getByText('Showing 1 of 1 venue')).toBeVisible();
    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByRole('row', {name: /Ada Guest/})).toBeVisible();
    await expect(page.getByText('Showing 1 of 1 reservation')).toBeVisible();
    await page.goto('/operations/events');
    await page.getByRole('tab', {name: 'Upcoming'}).click();
    await expect(page.getByText('Our night')).toBeVisible();
    await expect(page.getByText('Rival night')).toHaveCount(0);
    await page.goto('/admin/staff');
    await expect(page.getByRole('row', {name: /Olga Owner/})).toHaveCount(1);
    await expect(page.getByText(/Rival/)).toHaveCount(0);
});

test('switching the venue switches the guests, the events and the floor plans with it', async ({page, restaurant}) => {
    const bistro = await restaurant.addVenue('Second bistro');

    await restaurant.book('Ada Guest');
    await restaurant.addEvent({name: 'Jazz night', startsIn: 24});
    await restaurant.addEvent({name: 'Bistro party', startsIn: 24, venueId: bistro.venueId, floorId: bistro.floorId});
    await signIn(page, restaurant);
    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByRole('row', {name: /Ada Guest/})).toBeVisible();

    await page.goto('/venues');
    await page.getByRole('cell', {name: 'Second bistro'}).click();
    await arriveAtWork(page, bistro.venueId);
    await page.goto('/operations/reservations?mode=restaurant');
    await expect(page.getByText('No reservations found')).toBeVisible();
    await page.goto('/operations/events');
    await page.getByRole('tab', {name: 'Upcoming'}).click();
    await expect(page.getByText('Bistro party')).toBeVisible();
    await expect(page.getByText('Jazz night')).toHaveCount(0);
});

test('a team member reaches only the venues they are assigned to', async ({page, restaurant}) => {
    const bistro = await restaurant.addVenue('Second bistro');

    await signInMember(page, await restaurant.addMember({kind: 'manager', venueIds: [bistro.venueId]}));
    await expect(page.getByText('Second bistro')).toBeVisible();
    await page.goto('/venues');
    await expect(page.getByRole('cell', {name: 'Second bistro'})).toBeVisible();
    await expect(page.getByRole('cell', {name: 'Test restaurant'})).toHaveCount(0);
    await page.goto(`/operations/reservations/floor/${restaurant.floorId}`);
    await expect(page.getByText('This floor does not belong to the selected venue.')).toBeVisible();
});
