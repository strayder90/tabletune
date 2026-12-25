import {expect, menuEntries, signIn, signInMember, test} from './restaurant';

test('the owner adds a venue, and cannot save it under a name that is not allowed', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/venues');
    await page.getByRole('button', {name: 'Add Venue'}).click();
    const form = page.getByRole('dialog', {name: 'Create New Venue'});

    await form.getByRole('textbox', {name: 'Venue Name'}).fill('Rooftop #1!');
    await form.getByRole('textbox', {name: 'Address'}).fill('2 High Street');
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form.getByText('Only letters, numbers, and spaces allowed')).toBeVisible();
    expect(await restaurant.stored('venues')).toHaveLength(1);
    await form.getByRole('textbox', {name: 'Venue Name'}).fill('Rooftop');
    await form.getByRole('combobox', {name: 'Venue Type'}).click();
    await page.getByRole('option', {name: 'Bar', exact: true}).click();
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    await expect(page.getByRole('row', {name: /Rooftop bar 2 High Street/})).toBeVisible();
    expect((await restaurant.stored('venues')).find(({name}) => name === 'Rooftop'))
        .toMatchObject({ownerId: restaurant.id, organizationId: restaurant.organizationId, type: 'bar'});
});

test('a venue that stops serving day to day keeps its events but loses the scheduler', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    expect(await menuEntries(page)).toContain('schedule');

    await page.goto(`/venues/${restaurant.venueId}/edit`);
    const form = page.getByRole('dialog', {name: 'Edit Venue'});

    await form.getByRole('textbox', {name: 'Venue Name'}).fill('Night club');
    await form.getByRole('switch', {name: 'Day to day operations'}).uncheck();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();

    await page.getByRole('cell', {name: 'Night club'}).click();
    await page.waitForURL('**/dashboard');
    const entries = await menuEntries(page);

    expect(entries).toContain('events');
    expect(entries).not.toContain('schedule');
});

test('deleting a venue takes everything in it along, and nothing of the other venue', async ({page, restaurant}) => {
    const bistro = await restaurant.addVenue('Second bistro');
    const member = await restaurant.addMember({kind: 'manager', venueIds: [restaurant.venueId, bistro.venueId]});

    await restaurant.addEvent({name: 'Jazz night'});
    await restaurant.addEvent({name: 'Bistro party', venueId: bistro.venueId, floorId: bistro.floorId});
    await restaurant.book('Ada Guest');
    await signIn(page, restaurant, 'Second bistro');
    await page.goto(`/venues/${restaurant.venueId}/edit`);
    const form = page.getByRole('dialog', {name: 'Edit Venue'});
    const question = page.getByRole('dialog', {name: 'Delete Venue?'});

    await form.getByRole('button', {name: 'Delete'}).click();
    await question.getByRole('button', {name: 'Cancel'}).click();
    await expect(question).toBeHidden();
    expect(await restaurant.stored('venues')).toHaveLength(2);

    await form.getByRole('button', {name: 'Delete'}).click();
    await question.getByRole('button', {name: 'Delete'}).click();
    await expect(page.getByRole('cell', {name: 'Second bistro'})).toBeVisible();
    await expect(page.getByRole('cell', {name: 'Test restaurant'})).toHaveCount(0);

    expect((await restaurant.stored('venues')).map(({id}) => id)).toEqual([bistro.venueId]);
    expect((await restaurant.stored('events')).map(({name}) => name)).toEqual(['Bistro party']);
    expect((await restaurant.stored('floorMaps')).map(({id}) => id)).toEqual([bistro.floorId]);
    expect((await restaurant.stored('tables')).map(({id}) => id)).toEqual([bistro.tableId]);
    expect(await restaurant.stored('reservations')).toEqual([]);
    expect((await restaurant.stored('users')).find(({id}) => id === member.id)!.venueIds).toEqual([bistro.venueId]);
});

test('a manager can look up the venues but not add, change or delete one', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/venues');
    await expect(page.getByRole('cell', {name: 'Test restaurant'})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Add Venue'})).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Edit venue'})).toHaveCount(0);
    await page.goto(`/venues/${restaurant.venueId}/edit`);
    await expect(page.getByRole('heading', {name: 'No access'})).toBeVisible();
});
