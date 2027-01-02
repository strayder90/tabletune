import {openAdministration} from './overview';
import {chooseVenue, expect, openMenu, signIn, signInMember, submitLogin, test} from './restaurant';

const NEW_PASSWORD = 'another-long-one-2';

test('a changed name is what colleagues see from then on', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/admin/settings/account');
    const profile = page.getByRole('region', {name: 'Profile'});

    await expect(profile.getByRole('textbox', {name: 'First name'})).toHaveValue('Mia');
    await profile.getByRole('textbox', {name: 'First name'}).fill('');
    await profile.getByRole('button', {name: 'Save'}).click();
    await expect(profile.getByText('First name is required')).toBeVisible();
    await profile.getByRole('textbox', {name: 'First name'}).fill('Maria');
    await profile.getByRole('button', {name: 'Save'}).click();
    await expect(page.getByText('Profile updated.')).toBeVisible();
    await openMenu(page);
    await expect(page.getByRole('region', {name: 'Signed in as'}).getByText('Maria Member')).toBeVisible();

    await page.goto('/admin/staff');
    await expect(page.getByRole('row', {name: /Maria Member/})).toBeVisible();
    await expect(page.getByRole('row', {name: /Mia Member/})).toHaveCount(0);
});

test('the dashboard and the menu greet people by their name, and the menu adds email, venue and role', async ({page, secondDevice, restaurant}) => {
    await restaurant.addVenue('Second bistro');
    await signIn(page, restaurant, 'Second bistro');
    await expect(page.getByTestId('dashboard-sticky-header').getByText('Olga Owner')).toBeVisible();
    await openMenu(page);
    const owner = page.getByRole('region', {name: 'Signed in as'});

    for (const text of ['Olga Owner', restaurant.email, 'Second bistro', 'Venue Owner']) await expect(owner.getByText(text, {exact: true})).toBeVisible();
    await page.goto('/venues');
    await chooseVenue(page);
    await openMenu(page);
    await expect(owner.getByText('Test restaurant', {exact: true})).toBeVisible();
    await expect(owner.getByText('Second bistro')).toHaveCount(0);

    const member = await restaurant.addMember({custom: {}});

    await secondDevice.setViewportSize({width: 320, height: 568});
    await secondDevice.goto('/');
    await submitLogin(secondDevice, member.email, member.password);
    await secondDevice.getByRole('button', {name: 'Menu', exact: true}).click();
    const colleague = secondDevice.getByRole('region', {name: 'Signed in as'});

    // The name of the custom role, not the level behind it.
    for (const text of ['Mia Member', member.email, 'Custom role']) await expect(colleague.getByText(text, {exact: true})).toBeVisible();
    await expect(secondDevice.getByRole('button', {name: 'Toggle Dashboard section'})).toBeInViewport();
    expect(await secondDevice.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('a new password needs the old one, and only the new one opens the door afterwards', async ({page, secondDevice, restaurant}) => {
    const member = await restaurant.addMember({kind: 'hostess'});

    await signInMember(page, member);
    await page.goto('/admin/settings/security');
    const change = async (current: string, confirmation = NEW_PASSWORD) => {
        await page.getByRole('textbox', {name: 'Current password'}).fill(current);
        await page.getByRole('textbox', {name: 'New password', exact: true}).fill(NEW_PASSWORD);
        await page.getByRole('textbox', {name: 'Confirm new password'}).fill(confirmation);
        await page.getByRole('button', {name: 'Update password'}).click();
    };

    await change(member.password, 'something-else-3');
    await expect(page.getByText('Passwords do not match')).toBeVisible();
    await change('not-my-password');
    await expect(page.getByRole('textbox', {name: 'Current password'})).toHaveAccessibleDescription(/password/i);
    await change(member.password);
    await expect(page.getByText('Password updated.')).toBeVisible();

    await secondDevice.goto('/');
    await submitLogin(secondDevice, member.email, member.password);
    await expect(secondDevice.getByRole('alert')).toBeVisible();
    await submitLogin(secondDevice, member.email, NEW_PASSWORD);
    await secondDevice.waitForURL('**/dashboard');
});

for (const [who, role] of [['a manager', {kind: 'manager'}], ['staff', {kind: 'staff'}], ['a role without any right', {custom: {}}]] as const) {
    test(`${who} can change the own password`, async ({page, restaurant}) => {
        await signInMember(page, await restaurant.addMember(role));
        await page.goto('/admin/settings/security');
        await expect(page.getByRole('button', {name: 'Update password'})).toBeVisible();
    });
}

test('preferences are still there after a reload', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/admin/settings/general');
    await page.getByRole('combobox', {name: 'Currency'}).click();
    await page.getByRole('option', {name: /^USD/}).click();
    await page.getByRole('button', {name: 'Save preferences'}).click();
    await expect(page.getByText('Preferences saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('combobox', {name: 'Currency'})).toHaveText(/^USD/);
});

test('the owner opens pricing from the menu or an old link, and it warns when the chosen plan is too small', async ({page, restaurant}) => {
    await restaurant.addVenue('Second bistro');
    await signIn(page, restaurant);
    await openMenu(page);
    await page.getByRole('button', {name: 'Pricing'}).click();
    await expect(page.getByRole('heading', {name: 'Pricing', exact: true})).toBeVisible();
    await page.goto('/admin/settings/billing');
    await expect(page).toHaveURL(/:\d+\/pricing$/);
    const payment = page.getByRole('region', {name: 'Payment'});

    await expect(payment).toContainText('Your plan');
    await page.getByRole('button', {name: 'Choose Basic'}).click();
    await expect(payment.getByRole('alert')).toContainText('You already use more than Basic includes: 2 venues (1 included).');
    await page.getByRole('button', {name: 'Choose Pro'}).click();
    await expect(payment).toContainText('Pro · €139 per month');
    await expect(payment.getByRole('alert')).toHaveCount(0);
    await page.getByRole('button', {name: 'Choose Enterprise'}).click();
    await expect(payment).toContainText('Enterprise · €199 per month');
});

test('the owner asks for the deletion of the organization, TableTune sees it, and the owner takes it back', async ({page, secondDevice: theirs, admin, restaurant}) => {
    await signIn(page, restaurant);
    await page.goto('/admin/settings/account');
    const card = page.getByRole('region', {name: 'Delete organization'});

    await card.getByRole('textbox', {name: 'Reason (optional)'}).fill('We close in May.');
    await card.getByRole('button', {name: 'Request deletion'}).click();
    const question = page.getByRole('dialog', {name: `Request the deletion of ${restaurant.groupName}?`});

    await question.getByRole('button', {name: 'Cancel'}).click();
    await expect(question).toBeHidden();
    expect((await restaurant.organization())?.deletionRequestedAt).toBeUndefined();
    await card.getByRole('button', {name: 'Request deletion'}).click();
    await question.getByRole('button', {name: 'Request deletion'}).click();
    await expect(card.getByText(`You asked us to delete ${restaurant.groupName}`)).toBeVisible();
    await page.reload();
    await expect(card.getByText('Your reason: We close in May.')).toBeVisible();

    await openAdministration(theirs, admin, 'Requests');
    const request = theirs.getByRole('row', {name: new RegExp(restaurant.groupName)});

    await expect(request).toContainText('We close in May.');
    await request.getByRole('button', {name: `Delete ${restaurant.groupName}`}).click();
    const deletion = theirs.getByRole('dialog', {name: `Delete ${restaurant.groupName}?`});

    await deletion.getByRole('textbox', {name: /to confirm/}).fill(restaurant.groupName);
    await expect(deletion.getByRole('button', {name: 'Delete', exact: true})).toBeEnabled();

    await card.getByRole('button', {name: 'Keep my organization'}).click();
    await expect(card.getByRole('button', {name: 'Request deletion'})).toBeVisible();
    await expect(deletion.getByText(/The owner has just cancelled the request/)).toBeVisible();
    await expect(deletion.getByRole('button', {name: 'Delete', exact: true})).toBeDisabled();
    await deletion.getByRole('button', {name: 'Cancel'}).click();
    await expect(request).toHaveCount(0);
    expect(await restaurant.organization()).toMatchObject({name: restaurant.groupName, deletionRequestedAt: null, deletionReason: null});
});

test('a manager cannot ask for the deletion of the organization', async ({page, restaurant}) => {
    await signInMember(page, await restaurant.addMember({kind: 'manager'}));
    await page.goto('/admin/settings/account');
    await expect(page.getByRole('region', {name: 'Account details'})).toBeVisible();
    await expect(page.getByRole('region', {name: 'Delete organization'})).toHaveCount(0);
});
