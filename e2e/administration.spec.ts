import {randomUUID} from 'node:crypto';

import {expect, submitLogin, test} from './restaurant';

/** No other test has an organization with this name. */
const uniqueName = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;

test('an approved organization gets a login, and its owner starts with setting up the venue', async ({page, admin, secondDevice}) => {
    const name = uniqueName('Bella Vista');
    const slug = name.toLowerCase().replaceAll(' ', '-');

    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.waitForURL('**/administration/requests');

    // It appears without a reload.
    const {email} = await admin.requestAccount(name);

    await page.getByRole('button', {name: `Approve ${name}`}).click();
    const dialog = page.getByRole('dialog', {name: `Approve ${name}?`});

    await expect(dialog.getByText(`Team members log in like maria@${slug}.org`)).toBeVisible();
    await dialog.getByRole('button', {name: 'Approve', exact: true}).click();
    await expect(page.getByText(`${name} is approved. Elena gets an email to set a password.`)).toBeVisible();
    await expect(page.getByRole('button', {name: `Approve ${name}`})).toBeHidden();

    // Making the account for somebody else did not log the admin out.
    await page.reload();
    await page.getByRole('button', {name: 'Customers'}).click();
    await page.getByPlaceholder('Search for organizations or owners').fill(name);
    await expect(page.getByRole('row', {name: new RegExp(name)})).toContainText('Starts with the first login');
    expect(await admin.organization(name)).toMatchObject({slug, status: 'trial', trialDays: 30, trialStartedAt: null});

    await secondDevice.goto('/');
    await submitLogin(secondDevice, email, await admin.choosePassword(email));
    await secondDevice.waitForURL('**/onboarding');
    await secondDevice.goto('/administration/customers');
    await secondDevice.waitForURL('**/onboarding');
});

test('on a phone, cancel keeps a signup pending and declining removes only that request', async ({page, admin}) => {
    await page.setViewportSize({width: 360, height: 780});
    const name = uniqueName('Garden');
    const other = uniqueName('Terrace');
    await admin.requestAccount(name);
    await admin.requestAccount(other);
    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);

    const decline = page.getByRole('button', {name: `Decline ${name}`});
    const dialog = page.getByRole('dialog', {name: `Decline ${name}?`});
    await decline.click();
    await dialog.getByRole('button', {name: 'Cancel'}).click();
    await expect(dialog).toBeHidden();
    const approve = page.getByRole('button', {name: `Approve ${name}`});
    await expect(approve).toBeEnabled();
    await decline.click();
    await dialog.getByRole('button', {name: 'Decline'}).click();
    await expect(page.getByText(`The request of ${name} is declined.`)).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', {name: `Approve ${other}`})).toBeVisible();
    await expect(approve).toHaveCount(0);
});

test('a login that nobody approved gets nowhere', async ({page, admin}) => {
    const stranger = await admin.addStranger();

    await page.goto('/');
    await submitLogin(page, stranger.email, stranger.password);
    await expect(page.getByRole('heading', {name: 'Your account is not ready yet'})).toBeVisible();
    await page.goto('/onboarding');
    await expect(page.getByRole('heading', {name: 'Your account is not ready yet'})).toBeVisible();
    await page.getByRole('button', {name: 'Log Out'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
});

test('the admin activates a chosen plan, pauses the organization and turns it on again', async ({page, admin}) => {
    const name = uniqueName('Retro');

    await admin.requestAccount(name);
    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.getByRole('button', {name: `Approve ${name}`}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Approve', exact: true}).click();
    await expect(page.getByText(`${name} is approved.`)).toBeVisible();

    const {id} = (await admin.organization(name))!;

    await admin.choosePlan(id, 'pro');
    const activate = page.getByRole('button', {name: `Activate ${name}`});
    await activate.click();
    const activation = page.getByRole('dialog', {name: `Activate ${name}`});
    const plan = activation.getByRole('combobox', {name: /Plan/});
    await expect(plan).toContainText('Pro');
    const fieldBottom = await plan.evaluate(field => field.getBoundingClientRect().bottom);
    await plan.press('Enter');
    const menu = page.getByRole('listbox');
    await expect(menu.getByRole('option', {name: /Pro/, selected: true})).toBeVisible();
    await expect.poll(() => menu.evaluate(list => list.getBoundingClientRect().top)).toBeGreaterThanOrEqual(fieldBottom);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(plan).toContainText('Enterprise');
    await activation.getByRole('button', {name: 'Cancel'}).click();
    await expect(activation).toBeHidden();
    expect(await admin.organization(name)).toMatchObject({status: 'trial', requestedPlan: 'pro'});
    await activate.click();
    await expect(plan).toContainText('Pro');
    await activation.getByRole('button', {name: 'Activate plan'}).click();
    await expect(page.getByRole('button', {name: `Activate ${name}`})).toBeHidden();

    await page.getByRole('button', {name: 'Customers'}).click();
    await page.getByPlaceholder('Search for organizations or owners').fill(name);
    const row = page.getByRole('row', {name: new RegExp(name)});

    await expect(row).toContainText('No end date');
    await row.click();
    await page.getByRole('dialog', {name}).getByRole('button', {name: 'Pause'}).click();
    await page.getByRole('dialog', {name: `Pause ${name}?`}).getByRole('button', {name: 'Pause'}).click();
    await expect(page.getByRole('dialog', {name}).getByText('Paused by you')).toBeVisible();
    await page.getByRole('dialog', {name}).getByRole('button', {name: 'Turn on'}).click();
    await page.getByRole('dialog', {name: `Turn on ${name}?`}).getByRole('button', {name: 'Turn on'}).click();
    await expect(page.getByRole('dialog', {name}).getByText('No end date')).toBeVisible();
    expect(await admin.organization(name)).toMatchObject({status: 'active', plan: 'pro', requestedPlan: null, pausedAt: null});
});
