import {expect, submitLogin, test} from './restaurant';

test('a new owner sets up a venue and a floor, and only then gets to the dashboard', async ({page, newcomer}) => {
    await page.goto('/');
    await submitLogin(page, newcomer.email, newcomer.password);
    await page.waitForURL('**/onboarding');
    await page.goto('/dashboard');
    await page.waitForURL('**/onboarding');
    await expect(page.getByRole('button', {name: 'Go to Venues'})).toBeDisabled();

    await page.getByRole('button', {name: 'Start step', exact: true}).click();
    const venue = page.getByRole('dialog', {name: 'Create New Venue'});

    await venue.getByRole('textbox', {name: 'Venue Name'}).fill('First place');
    await venue.getByRole('textbox', {name: 'Address'}).fill('1 First Street');
    await venue.getByRole('button', {name: 'Create'}).click();
    await expect(venue).toBeHidden();
    await expect(page.getByRole('button', {name: 'View Venue'})).toBeVisible();

    // The progress survives a reload.
    await page.reload();
    await page.getByRole('button', {name: 'Start step', exact: true}).click();
    const floor = page.getByRole('dialog', {name: 'New Floor Map'});

    await floor.getByRole('textbox', {name: 'Name', exact: true}).fill('Ground floor');
    await floor.getByRole('button', {name: 'Create'}).click();
    await expect(floor).toBeHidden();
    await page.getByRole('button', {name: 'Go to Venues'}).click();
    await page.getByRole('cell', {name: 'First place'}).click();
    await page.waitForURL('**/dashboard');
    await expect(page.getByRole('heading', {name: 'Overview'})).toBeVisible();

    // The owner and the first venue start the organization that everything later belongs to.
    expect(await newcomer.stored('users')).toEqual([expect.objectContaining({id: newcomer.id, role: 'venue_owner', organizationId: newcomer.id})]);
    expect(await newcomer.stored('venues')).toEqual([expect.objectContaining({name: 'First place', ownerId: newcomer.id, organizationId: newcomer.id})]);
    expect(await newcomer.stored('floorMaps')).toEqual([expect.objectContaining({name: 'Ground floor', activeMap: true})]);
});
