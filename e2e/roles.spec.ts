import type {Page} from '@playwright/test';

import {expect, menuEntries, signIn, signInMember, test} from './restaurant';

const noAccess = (page: Page) => page.getByRole('heading', {name: 'No access'});

const ROLES = [
    {
        kind: 'manager',
        menu: ['dashboard', 'venues', 'floor-maps', 'events', 'tables', 'reservations', 'schedule', 'staff', 'roles', 'settings', 'analytics'],
        closed: ['/venues/add', '/pricing'],
    },
    {
        kind: 'hostess',
        menu: ['dashboard', 'events', 'reservations', 'schedule', 'staff', 'settings'],
        closed: ['/venues', '/floor-maps', '/operations/tables', '/operations/events/add', '/admin/roles', '/analytics', '/pricing'],
    },
    {
        kind: 'staff',
        menu: ['dashboard', 'events', 'reservations', 'schedule', 'settings'],
        closed: ['/venues', '/floor-maps', '/operations/tables', '/operations/events/add', '/admin/staff', '/admin/roles', '/analytics', '/pricing'],
    },
] as const;

for (const {kind, menu, closed} of ROLES) {
    test(`a ${kind} is offered only what the role allows, and typed addresses do not get further`, async ({page, restaurant}) => {
        await signInMember(page, await restaurant.addMember({kind}));
        expect(await menuEntries(page)).toEqual(menu);
        await expect(page.getByRole('button', {name: 'Contact Support'})).toBeVisible();
        await expect(page.getByRole('button', {name: 'Pricing'})).toHaveCount(0);

        for (const path of closed) {
            await page.goto(path);
            await expect(noAccess(page), path).toBeVisible();
        }
    });
}

test('a role that may only look at reservations is offered no way to change them', async ({page, restaurant}) => {
    const reservationId = await restaurant.book('Ada Guest');

    await signInMember(page, await restaurant.addMember({custom: {permissions: {reservations: 1, schedule: 0}}}));
    await page.goto('/operations/reservations?mode=restaurant');
    await page.getByRole('row', {name: /Ada Guest/}).click();
    const details = page.getByRole('dialog', {name: 'Reservation Details'});

    await expect(details).toContainText('Ada Guest');
    await expect(details.getByRole('button', {name: 'Check', exact: true})).toHaveCount(0);
    await details.getByRole('button', {name: 'Close', exact: true}).click();
    await expect(page.getByRole('button', {name: 'Add Reservation'})).toHaveCount(0);
    await expect(page.getByRole('button', {name: 'Actions for Ada Guest'})).toHaveCount(0);

    for (const path of ['add', `${reservationId}/edit?mode=restaurant`]) {
        await page.goto(`/operations/reservations/${path}`);
        await expect(noAccess(page), path).toBeVisible();
    }
});

test('the owner makes a role, and whoever gets it can do exactly that', async ({page, secondDevice: theirs, restaurant}) => {
    const member = await restaurant.addMember({kind: 'staff', firstName: 'Mia'});

    await signIn(page, restaurant);
    await page.goto('/admin/roles');
    await page.getByRole('button', {name: 'Add Role'}).click();
    const form = page.getByRole('dialog', {name: 'Add Role'});

    await form.getByRole('textbox', {name: 'Role Name'}).fill('Floor planner');
    await form.getByRole('checkbox', {name: 'Select all Floor Maps permissions'}).check();
    await form.getByRole('button', {name: 'Create'}).click();
    await expect(form).toBeHidden();
    const role = (await restaurant.stored('roles')).find(({name}) => name === 'Floor planner')!;

    expect(role.permissions).toMatchObject({floors: 15});

    await page.goto(`/admin/staff/${member.id}/edit`);
    const user = page.getByRole('dialog', {name: 'Edit User'});

    await user.getByRole('combobox', {name: 'Role'}).click();
    await page.getByRole('option', {name: 'Floor planner'}).click();
    await user.getByRole('button', {name: 'Save'}).click();
    await expect(user).toBeHidden();

    await signInMember(theirs, member);
    await expect(noAccess(theirs)).toBeVisible();
    await theirs.goto('/floor-maps');
    await expect(theirs.getByRole('button', {name: 'Add Floor'})).toBeVisible();
    await theirs.goto('/operations/reservations');
    await expect(noAccess(theirs)).toBeVisible();

    // A role that somebody has cannot be deleted, or that person would be left with nothing.
    await page.goto(`/admin/roles/${role.id}/edit`);
    await page.getByRole('button', {name: 'Delete'}).click();
    await expect(page.getByRole('alert')).toContainText('1 person has this role');
    expect((await restaurant.stored('roles')).some(({id}) => id === role.id)).toBe(true);
});

test('taking a permission away from a role closes the page for everybody who has it', async ({page, secondDevice: theirs, restaurant}) => {
    const hostess = await restaurant.addMember({kind: 'hostess'});

    await signInMember(theirs, hostess);
    await theirs.goto('/admin/staff');
    await expect(theirs.getByRole('row', {name: /Olga Owner/})).toBeVisible();

    await signIn(page, restaurant);
    await page.goto(`/admin/roles/${hostess.roleId}/edit`);
    const form = page.getByRole('dialog', {name: /Edit Role|Hostess/});

    await form.getByRole('checkbox', {name: 'Select all Staff permissions'}).click();
    await form.getByRole('checkbox', {name: 'Select all Staff permissions'}).uncheck();
    await form.getByRole('button', {name: 'Save'}).click();
    await expect(form).toBeHidden();

    await theirs.reload();
    await expect(noAccess(theirs)).toBeVisible();
});
