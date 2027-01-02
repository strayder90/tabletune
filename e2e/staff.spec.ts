import {randomUUID} from 'node:crypto';

import type {Page} from '@playwright/test';

import {findLogin} from './organization';
import {choosePasswordFromEmail, expect, fillInColleague, signIn, signInMember, submitLogin, test} from './restaurant';

const PASSWORD = 'TableTune!2027Pa';
const NO_ACCESS = 'Your account has no access';
const newUserForm = (page: Page) => page.getByRole('dialog', {name: 'Create New User'});
const create = (page: Page) => newUserForm(page).getByRole('button', {name: 'Create'}).click();
const newEmail = () => `nora-${randomUUID()}@helping-hands-test.org`;

async function askForLink(page: Page, email: string): Promise<void> {
    await page.getByRole('link', {name: 'Forgot password?'}).click();
    await page.getByRole('textbox', {name: 'Email Address'}).fill(email);
    await page.getByRole('button', {name: 'Send reset link'}).click();
    await expect(page.getByRole('status')).toContainText('If this email is eligible');
}

/** What the page asks Firebase to do with logins, in order. */
function watchLogins(page: Page): string[] {
    const asked: string[] = [];

    page.on('request', (request) => {
        const action = /accounts:(\w+)/.exec(request.url())?.[1];

        if (action && request.method() === 'POST' && action !== 'lookup') asked.push(action);
    });

    return asked;
}

test('somebody the owner adds chooses a password from the email and works with the role they were given', async ({page, secondDevice: theirs, restaurant}) => {
    const email = newEmail();

    await signIn(page, restaurant);
    await page.goto('/admin/staff');
    const room = page.getByTestId('user-limit');
    const form = newUserForm(page);
    const address = form.getByRole('textbox', {name: 'Email address'});
    const asked = watchLogins(page);

    await expect(room).toContainText('1 of 50 users');
    await page.getByRole('button', {name: 'Add User'}).click();
    await expect(form.getByRole('button', {name: 'Create'})).toBeDisabled();
    await expect(address).toHaveAttribute('type', 'email');
    await expect(form.getByText('An email will be sent to this address so the employee can set their password and access TableTune.')).toBeVisible();
    await expect(form.getByLabel(/password/i)).toHaveCount(0);

    await fillInColleague(form, 'nora');
    await create(page);
    await expect(form.getByText('Enter a valid email address')).toBeVisible();
    await address.fill('nora@retro.org.invalid');
    await create(page);
    await expect(form.getByText('Use an address where this person gets their email')).toBeVisible();
    expect(asked).toEqual([]);

    await address.fill(` ${email.toUpperCase()} `);
    await create(page);
    await expect(form).toBeHidden();
    await expect(page.getByText(`Staff member added. A password setup email has been sent to ${email}.`)).toBeVisible();
    await expect(page.getByRole('row', {name: /Nora Newcomer.*Hostess.*Test restaurant.*Active/})).toContainText(email);
    await expect(room).toContainText('You can add 48 more');
    expect(asked).toEqual(['signUp', 'sendOobCode']);

    const login = await findLogin(email);

    expect((await restaurant.stored('users')).find(({id}) => id === login?.id)).toMatchObject(
        {email, organizationId: restaurant.organizationId, venueIds: [restaurant.venueId], role: 'hostess', isActive: true, createdBy: restaurant.id});

    await theirs.setViewportSize({width: 390, height: 844});
    await choosePasswordFromEmail(theirs, email, PASSWORD);
    await submitLogin(theirs, email, PASSWORD);
    await theirs.waitForURL('**/dashboard');
    await expect(theirs.getByRole('img', {name: 'Floor preview: Dining Room'})).toBeVisible();
    await theirs.goto('/analytics');
    await expect(theirs.getByRole('heading', {name: 'No access'})).toBeVisible();
    // Employees set up nothing: there is still the one organization with its one venue, and no second user.
    await theirs.goto('/onboarding');
    await expect(theirs.getByText('Create your first Venue')).toHaveCount(0);
    expect(await restaurant.stored('venues')).toHaveLength(1);
    expect(await restaurant.stored('users')).toHaveLength(2);
    // The owner stayed signed in all along.
    await page.reload();
    await expect(page.getByRole('row', {name: /Olga Owner/})).toBeVisible();
});

test('an address that has an account already is refused, whoever it belongs to, and that account stays as it is', async ({page, secondDevice: theirs, restaurant, competitor}) => {
    const colleague = await restaurant.addMember({kind: 'manager'});
    const before = [await restaurant.stored('users'), await competitor.stored('users')];
    const form = newUserForm(page);

    await signIn(page, restaurant);
    const asked = watchLogins(page);

    await page.goto('/admin/staff/add');
    await fillInColleague(form, competitor.email, {role: 'Staff'});

    for (const email of [competitor.email, colleague.email]) {
        await form.getByRole('textbox', {name: 'Email address'}).fill(email);
        await create(page);
        await expect(form.getByRole('alert')).toContainText('An account with this email already exists.');
        await expect(form.getByRole('textbox', {name: 'Email address'})).toHaveValue(email);
        await expect(form.getByRole('textbox', {name: 'First Name'})).toHaveValue('Nora');
        // Nothing about the other customer.
        await expect(form.getByText(competitor.groupName)).toHaveCount(0);
    }
    expect([await restaurant.stored('users'), await competitor.stored('users')]).toEqual(before);
    expect(asked).toEqual(['signUp', 'signUp']);
    await signIn(theirs, competitor);
});

test('two people who add the same address in the same moment make one colleague', async ({page, secondDevice, restaurant}) => {
    const email = newEmail();
    const devices = [page, secondDevice];

    for (const device of devices) {
        await signIn(device, restaurant);
        await device.goto('/admin/staff/add');
        await fillInColleague(newUserForm(device), email);
    }
    await Promise.all(devices.map(create));
    const added = (device: Page) => device.getByText('Staff member added.', {exact: false});
    const refused = (device: Page) => newUserForm(device).getByRole('alert').filter({hasText: 'already exists'});

    for (const device of devices) await expect(added(device).or(refused(device))).toBeVisible();
    const outcomes = await Promise.all(devices.map(async (device) => await added(device).isVisible() ? 'added' : 'refused'));

    expect(outcomes.sort()).toEqual(['added', 'refused']);
    const found = (await restaurant.stored('users')).filter((user) => user.email === email);

    expect(found.map(({id}) => id as string)).toEqual([(await findLogin(email))!.id]);
});

test('somebody whose email failed is there all the same, and gets it with another try', async ({page, secondDevice: theirs, restaurant}) => {
    const email = newEmail();

    await signIn(page, restaurant);
    await page.goto('/admin/staff/add');
    await fillInColleague(newUserForm(page), email);
    const asked = watchLogins(page);

    await page.route(/accounts:sendOobCode/, (route) => route.abort(), {times: 2});
    await create(page);
    await expect(newUserForm(page)).toBeHidden();
    await expect(page.getByText(/The staff account was created, but we couldn.t send the password setup email\. Please try sending it again\./)).toBeVisible();
    await page.getByRole('button', {name: 'Send again'}).click();
    await expect(page.getByText(/The password setup email wasn.t sent/)).toBeVisible();
    await page.getByRole('button', {name: 'Send again'}).click();
    await expect(page.getByText(`A password setup email has been sent to ${email}.`, {exact: true})).toBeVisible();

    // Also later, from the details, but not again and again.
    const login = (await findLogin(email))!;

    await page.getByRole('row', {name: /Nora Newcomer/}).click();
    await page.getByRole('dialog', {name: /Nora Newcomer/}).getByRole('button', {name: 'Resend password setup email'}).click();
    await expect(page.getByText(/An email was sent less than a minute ago/)).toBeVisible();
    expect(asked).toEqual(['signUp', 'sendOobCode', 'sendOobCode', 'sendOobCode']);
    expect((await restaurant.stored('users')).filter((user) => user.email === email).map(({id}) => id as string)).toEqual([login.id]);

    await choosePasswordFromEmail(theirs, email, PASSWORD);
    await submitLogin(theirs, email, PASSWORD);
    await theirs.waitForURL('**/dashboard');
});

test('somebody without the right can neither add people nor send them an email', async ({page, restaurant}) => {
    const colleague = await restaurant.addMember({kind: 'hostess', firstName: 'Colin'});
    const viewer = await restaurant.addMember({custom: {permissions: {staff: 1}}});

    await signInMember(page, viewer);
    await page.goto('/admin/staff');
    await expect(page.getByRole('row', {name: /Colin/})).toBeVisible();
    await expect(page.getByRole('button', {name: 'Add User'})).toHaveCount(0);
    await page.goto(`/admin/staff/${colleague.id}/details`);
    await expect(page.getByRole('dialog', {name: /Colin/}).getByText(colleague.email)).toBeVisible();
    await expect(page.getByRole('button', {name: 'Resend password setup email'})).toHaveCount(0);
    await page.goto('/admin/staff/add');
    await expect(newUserForm(page)).toHaveCount(0);
});

for (const [device, width, height] of [['a small phone', 320, 568], ['a phone', 390, 844], ['a computer', 1280, 800]] as const) {
    test(`the form for a new colleague and their details fit on ${device}`, async ({page, restaurant}) => {
        const member = await restaurant.addMember({kind: 'hostess'});

        await signIn(page, restaurant);
        await page.setViewportSize({width, height});

        for (const scheme of ['light', 'dark']) {
            await page.evaluate((mode) => localStorage.setItem('tabletune.theme', mode), scheme);
            await page.goto('/admin/staff/add');
            const address = newUserForm(page).getByRole('textbox', {name: 'Email address'});

            await address.fill('nora');
            await address.scrollIntoViewIfNeeded();
            expect((await address.boundingBox())!.width).toBeGreaterThan(200);
            await expect(address).toHaveAttribute('autocomplete', 'email');
            await page.screenshot({path: test.info().outputPath(`form-${scheme}.png`)});
            await page.goto(`/admin/staff/${member.id}/details`);
            const resend = page.getByRole('button', {name: 'Resend password setup email'});

            await expect(resend).toBeInViewport({ratio: 1});
            // The window has opened completely, so that its buttons have their real size.
            await expect(page.getByRole('dialog')).toHaveCSS('opacity', '1');
            await expect.poll(async () => (await resend.boundingBox())!.height).toBeGreaterThanOrEqual(44);
            await expect(page.getByRole('dialog').getByText('Close', {exact: true})).toBeInViewport({ratio: 1});
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
            await page.screenshot({path: test.info().outputPath(`details-${scheme}.png`)});
        }
    });
}

for (const emailEnding of ['luminus.org', 'retro.org.invalid']) {
    test(`a colleague with a login from before everybody had a real email still gets in: ${emailEnding}`, async ({page, restaurant}) => {
        await signInMember(page, await restaurant.addMember({kind: 'hostess', emailEnding}));
        await expect(page.getByText('Test restaurant')).toBeVisible();
    });
}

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

    // A new password is no way around it.
    await theirs.getByRole('button', {name: 'Log Out'}).click();
    await askForLink(theirs, member.email);
    await choosePasswordFromEmail(theirs, member.email, PASSWORD, 'recovery');
    await submitLogin(theirs, member.email, PASSWORD);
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
    await expect(theirs.getByRole('heading', {name: NO_ACCESS})).toBeVisible();

    for (const path of ['/onboarding', '/venues', '/operations/reservations?mode=restaurant']) {
        await theirs.goto(path);
        await expect(theirs.getByRole('heading', {name: NO_ACCESS}), path).toBeVisible();
        await expect(theirs.getByText(/Test restaurant|Ada Guest|Welcome to TableTune/), path).toHaveCount(0);
    }
    await theirs.getByRole('button', {name: 'Log Out'}).click();
    await askForLink(theirs, member.email);
    await choosePasswordFromEmail(theirs, member.email, PASSWORD, 'recovery');
    await submitLogin(theirs, member.email, PASSWORD);
    await expect(theirs.getByRole('heading', {name: NO_ACCESS})).toBeVisible();
    expect((await restaurant.stored('users')).map(({id}) => id as string)).toEqual([restaurant.id]);
});

test('the login address of a colleague cannot be edited, and saving other changes leaves it as it was', async ({page, restaurant}) => {
    const member = await restaurant.addMember({kind: 'hostess'});

    await signIn(page, restaurant);
    await page.goto(`/admin/staff/${member.id}/edit`);
    const form = page.getByRole('dialog', {name: 'Edit User'});

    await expect(form.getByRole('textbox', {name: 'Email address'})).toHaveValue(member.email);
    await expect(form.getByRole('textbox', {name: 'Email address'})).toBeDisabled();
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
