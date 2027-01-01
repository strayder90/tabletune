import {randomUUID} from 'node:crypto';

import type {Locator, Page} from '@playwright/test';

import {expect, signIn, signInMember, submitLogin, test} from './restaurant';

const PASSWORD = 'long-enough-1';
const newUserForm = (page: Page) => page.getByRole('dialog', {name: 'Create New User'});

async function fillInNora(form: Locator, {email, password, role}: {email: string; password: string; role: string}): Promise<void> {
    await form.getByRole('textbox', {name: 'First Name'}).fill('Nora');
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Newcomer');
    await form.getByRole('textbox', {name: 'Email'}).fill(email);
    await form.getByRole('textbox', {name: 'Password'}).fill(password);
    await form.getByRole('combobox', {name: 'Role'}).click();
    await form.page().getByRole('option', {name: role, exact: true}).click();
    await form.getByRole('button', {name: /^Venues/}).click();
    await form.getByRole('checkbox', {name: 'Test restaurant'}).click();
}

test('somebody the owner adds can log in and work with the role they were given', async ({page, secondDevice: theirs, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/admin/staff');
    const room = page.getByTestId('user-limit');

    await expect(room).toContainText('1 of 50 users');
    await page.getByRole('button', {name: 'Add User'}).click();
    const form = newUserForm(page);

    await expect(form.getByRole('button', {name: 'Create'})).toBeDisabled();
    // Short names are free in every organization, because the address ends with its own name.
    await fillInNora(form, {email: 'nora', password: 'short', role: 'Hostess'});
    await expect(form.getByText(`Logs in as nora@${restaurant.slug}.org`)).toBeVisible();
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form.getByText('Password must be at least 8 characters')).toBeVisible();
    await form.getByRole('textbox', {name: 'Password'}).fill(PASSWORD);
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    await expect(page.getByRole('row', {name: /Nora Newcomer.*Hostess.*Test restaurant.*Active/})).toBeVisible();
    await expect(room).toContainText('You can add 48 more');

    const nora = (await restaurant.stored('users')).find(({firstName}) => firstName === 'Nora')!;

    expect(nora).toMatchObject({email: `nora@${restaurant.slug}.org`, organizationId: restaurant.organizationId, venueIds: [restaurant.venueId], role: 'hostess'});
    await signInMember(theirs, {id: nora.id, email: nora.email, password: PASSWORD});
    await expect(theirs.getByText('Test restaurant')).toBeVisible();
    await theirs.goto('/analytics');
    await expect(theirs.getByRole('heading', {name: 'No access'})).toBeVisible();
});

test('an email address that is already taken is refused, and what was typed stays', async ({page, restaurant}) => {
    const nora = {email: `nora-${randomUUID()}`, password: PASSWORD, role: 'Staff'};
    const form = newUserForm(page);

    await signIn(page, restaurant);
    await page.goto('/admin/staff/add');
    await fillInNora(form, nora);
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();

    await page.goto('/admin/staff/add');
    await fillInNora(form, nora);
    await form.getByRole('button', {name: 'Create'}).click();

    await expect(form.getByRole('alert')).toContainText('An account with this email already exists.');
    await expect(form.getByRole('textbox', {name: 'Email'})).toHaveValue(nora.email);
    await expect(form.getByRole('textbox', {name: 'First Name'})).toHaveValue('Nora');
    expect((await restaurant.stored('users')).filter(({firstName}) => firstName === 'Nora')).toHaveLength(1);
});

test('a colleague whose login was made before organizations had a name of their own still gets in', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'hostess', hasOldLogin: true}));
    await expect(page.getByText('Test restaurant')).toBeVisible();
});

test('turning somebody off locks them out, and turning them on lets them back in', async ({page, secondDevice: theirs, restaurant}) => {
    const member = await restaurant.addMember({kind: 'hostess'});
    const setActive = async (active: boolean) => {
        await page.goto(`/admin/staff/${member.id}/edit`);
        const form = page.getByRole('dialog', {name: 'Edit User'});

        await form.getByRole('switch', {name: 'Active'}).setChecked(active);
        await form.getByRole('button', {name: 'Save'}).click();
        await expect(form).toBeHidden();
    };

    await signIn(page, restaurant);
    await signInMember(theirs, member);
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();

    await setActive(false);
    await theirs.reload();
    await expect(theirs.getByRole('heading', {name: 'Your account is turned off'})).toBeVisible();

    await setActive(true);
    await theirs.reload();
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();
});

test('somebody who was deleted is gone from the list and sees nothing any more', async ({page, secondDevice: theirs, restaurant}) => {
    const member = await restaurant.addMember({kind: 'manager'});

    await restaurant.book('Ada Guest');
    await signIn(page, restaurant);
    await page.goto(`/admin/staff/${member.id}/edit`);
    await page.getByRole('dialog', {name: 'Edit User'}).getByRole('button', {name: 'Delete'}).click();
    await page.getByRole('dialog', {name: 'Delete User?'}).getByRole('button', {name: 'Delete'}).click();
    await expect(page.getByRole('row', {name: /Olga Owner/})).toBeVisible();
    await expect(page.getByRole('row', {name: /Mia Member/})).toHaveCount(0);

    await theirs.goto('/');
    await submitLogin(theirs, member.email, member.password);
    // Only a server could remove the login itself, so the app has to say it.
    await expect(theirs.getByRole('heading', {name: 'Your account was removed'})).toBeVisible();

    for (const path of ['/onboarding', '/venues', '/operations/reservations?mode=restaurant']) {
        await theirs.goto(path);
        await expect(theirs.getByRole('heading', {name: 'Your account was removed'}), path).toBeVisible();
        await expect(theirs.getByText(/Test restaurant|Ada Guest|Welcome to TableTune/), path).toHaveCount(0);
    }
    await theirs.getByRole('button', {name: 'Log Out'}).click();
    await expect(theirs.getByRole('button', {name: 'Log In'})).toBeVisible();
});

test('the login address of a colleague cannot be edited, and saving other changes leaves it as it was', async ({page, restaurant}) => {
    const member = await restaurant.addMember({kind: 'hostess'});

    await signIn(page, restaurant);
    await page.goto(`/admin/staff/${member.id}/edit`);
    const form = page.getByRole('dialog', {name: 'Edit User'});

    await expect(form.getByRole('textbox', {name: 'Email'})).toHaveValue(member.email);
    await expect(form.getByRole('textbox', {name: 'Email'})).toBeDisabled();
    await form.getByRole('textbox', {name: 'Last Name'}).fill('Huber');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByRole('row', {name: /Mia Huber/})).toContainText(member.email);
    expect((await restaurant.stored('users')).find(({id}) => id === member.id)).toMatchObject({lastName: 'Huber', email: member.email});
});

test('search, role and venue narrow the list of users down together', async ({page, restaurant}) => {
    const bistro = await restaurant.addVenue('Second bistro');

    await restaurant.addMember({kind: 'hostess', firstName: 'Hanna'});
    await restaurant.addMember({kind: 'hostess', firstName: 'Heidi'});
    await restaurant.addMember({kind: 'manager', firstName: 'Hugo'});
    await restaurant.addMember({kind: 'hostess', firstName: 'Bruno', venueIds: [bistro.venueId]});
    await signIn(page, restaurant);
    await page.goto('/admin/staff');
    const people = page.getByRole('row').filter({has: page.getByRole('button', {name: 'Edit user'})});
    const choose = async (filter: string, option: string) => {
        await page.getByRole('combobox', {name: filter}).click();
        await page.getByRole('option', {name: option, exact: true}).click();
    };

    // The list starts with the people of the venue that is being worked on.
    await expect(people).toHaveCount(4);
    await choose('Role', 'Hostess');
    await expect(people).toHaveCount(2);
    await page.getByRole('textbox', {name: 'Search users...'}).fill('hei');
    await expect(people).toHaveCount(1);
    await expect(people).toContainText('Heidi');
    await choose('Venue', 'Second bistro');
    await expect(page.getByText('No users found.')).toBeVisible();
    await page.getByRole('textbox', {name: 'Search users...'}).clear();
    await expect(people).toHaveCount(1);
    await expect(people).toContainText('Bruno');
});

test('a manager can change a colleague but not the owner', async ({page, restaurant}) => {
    const colleague = await restaurant.addMember({kind: 'staff', firstName: 'Colin'});

    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/admin/staff');
    await page.getByRole('row', {name: /Colin/}).getByRole('button', {name: 'Edit user'}).click();
    const form = page.getByRole('dialog', {name: 'Edit User'});

    await form.getByRole('textbox', {name: 'Phone Number'}).fill('+43 660 1234567');
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();
    expect((await restaurant.stored('users')).find(({id}) => id === colleague.id)).toMatchObject({phoneNumber: '+43 660 1234567', role: 'staff'});

    await expect(page.getByRole('row', {name: /Olga Owner/}).getByRole('button', {name: 'Edit user'})).toHaveCount(0);
    await page.goto(`/admin/staff/${restaurant.id}/edit`);
    await page.waitForURL('**/admin/staff');
    await expect(form).toHaveCount(0);
});
