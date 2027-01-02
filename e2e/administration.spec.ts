import {randomUUID} from 'node:crypto';

import {openAdministration, tab} from './overview';
import {getPasswordResetCode} from './organization';
import {expect, signInMember, submitLogin, test} from './restaurant';

/** No other test has an organization with this name. */
const uniqueName = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;

test('an approved organization gets a login, and its owner starts with setting up the venue', async ({page, admin, secondDevice}) => {
    const name = uniqueName('Bella Vista');
    const slug = name.toLowerCase().replaceAll(' ', '-');

    await openAdministration(page, admin, 'Requests');

    // It appears without a reload.
    const {email} = await admin.requestAccount(name);

    await page.getByRole('button', {name: `Approve ${name}`}).click();
    const dialog = page.getByRole('dialog', {name: `Approve ${name}?`});

    await expect(dialog.getByText(`Team members log in like maria@${slug}.org`)).toBeVisible();
    await dialog.getByRole('button', {name: 'Approve', exact: true}).click();
    const welcome = page.getByRole('dialog', {name: /Send Elena a welcome message/});
    await expect(welcome.getByLabel('To', {exact: true})).toHaveValue(email);
    expect(await welcome.getByLabel('Message', {exact: true}).inputValue()).toContain(new URL('/welcome', page.url()).href);
    await expect(welcome.getByText(`${name} is approved. The password email is on its way.`)).toBeVisible();
    await expect(welcome.getByRole('button', {name: 'Copy email address'})).toBeVisible();
    await expect(welcome.getByRole('button', {name: 'Copy subject'})).toBeVisible();
    await page.screenshot({path: test.info().outputPath('welcome-message.png')});
    await welcome.getByRole('button', {name: 'Dismiss message'}).click();
    await expect(welcome.getByRole('alert')).toHaveCount(0);
    await welcome.getByRole('button', {name: 'Not now'}).click();
    await expect(page.getByRole('button', {name: `Approve ${name}`})).toBeHidden();

    // Making the account for somebody else did not log the admin out.
    await page.reload();
    await tab(page, 'Customers').click();
    await page.getByPlaceholder('Search for organizations or owners').fill(name);
    const row = page.getByRole('row', {name: new RegExp(name)});

    await expect(row).toContainText('Starts with the first login');

    // "Not now" is not "sent": the reminder is still there after the reload, until the admin says that the message went out.
    await expect(row).toContainText('Pending');
    const reminder = page.getByRole('alert').filter({hasText: 'welcome message'});
    await expect(reminder).toBeVisible();
    await reminder.getByRole('button', {name: 'Close reminder'}).click();
    await expect(reminder).toBeHidden();
    await expect(row).toContainText('Pending');
    await page.getByRole('button', {name: `Actions for ${name}`}).click();
    await page.getByRole('menuitem', {name: 'Send welcome message'}).click();
    await welcome.getByRole('button', {name: 'Mark as sent'}).click();
    await expect(welcome).toBeHidden();
    await expect(row).toContainText('Sent');
    await page.reload();
    await page.getByPlaceholder('Search for organizations or owners').fill(name);
    await expect(row).toContainText('Sent');
    await expect(page.getByRole('button', {name: `Write the email to ${name}`})).toHaveCount(0);
    await page.getByRole('button', {name: `Actions for ${name}`}).click();
    await expect(page.getByRole('menuitem', {name: 'Send password email again'})).toBeVisible();
    await expect(page.getByRole('menuitem', {name: 'Send welcome message'})).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await admin.organization(name)).toMatchObject({slug, status: 'trial', trialDays: 30, trialStartedAt: null});

    const oobCode = await getPasswordResetCode(email);
    const continueUrl = new URL('/welcome?flow=onboarding', page.url()).href;
    const url = '/auth/action?' + new URLSearchParams({mode: 'resetPassword', oobCode, continueUrl});
    const password = 'TableTune!2027Pa';

    await secondDevice.setViewportSize({width: 390, height: 844});
    await secondDevice.goto(url);
    await expect(secondDevice.getByLabel('Email address')).toHaveValue(email);
    await expect(secondDevice).toHaveURL(/\/auth\/action$/);
    const create = secondDevice.getByRole('button', {name: 'Create password'});

    await secondDevice.getByLabel(/^New password/i).fill(password);
    await secondDevice.getByLabel(/^Confirm password/i).fill(password + 'x');
    await expect(create).toBeDisabled();
    await secondDevice.getByLabel(/^Confirm password/i).fill(password);
    await create.click();
    await expect(secondDevice.getByRole('dialog', {name: 'Your password is ready!'})).toBeVisible();
    // Nothing dims or blurs the page behind either window, so the form must be gone as well.
    const overlay = secondDevice.locator('.MuiBackdrop-root');

    await expect(overlay).toHaveCount(0);
    await expect(secondDevice.getByLabel('Email address')).toHaveCount(0);
    await secondDevice.getByRole('button', {name: 'Install TableTune'}).click();
    await expect(secondDevice.getByRole('tab')).toHaveCount(3);
    await expect(overlay).toHaveCount(0);
    const login = secondDevice.getByRole('link', {name: 'Continue to login'});

    await expect(login).toHaveCSS('border-top-style', 'solid');
    await expect(login).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(login).toHaveAttribute('href', '/');
    await expect(secondDevice.getByRole('link', {name: /QR code/})).toHaveAttribute('href', new URL('/welcome?install=1', page.url()).href);
    await secondDevice.getByRole('tab', {name: 'iPhone & iPad'}).click();
    await expect(secondDevice.getByText('Tap Share in Safari')).toBeVisible();
    await secondDevice.getByRole('button', {name: 'Close installation guide'}).click();
    await secondDevice.getByText('Continue to login').click();
    await expect(secondDevice).toHaveURL(/\/$/);
    await secondDevice.goto(url);
    await expect(secondDevice.getByRole('alert')).toContainText('already used');
    await secondDevice.getByText('Continue to login').click();
    await submitLogin(secondDevice, email, password);
    await secondDevice.waitForURL('**/onboarding');
    await secondDevice.goto('/administration/customers');
    await secondDevice.waitForURL('**/onboarding');
});

test('an approved owner gets the password email also while Firebase refuses the address of the welcome page', async ({page, admin}) => {
    const name = uniqueName('Casa Nova');
    const {email} = await admin.requestAccount(name);
    let refused = 0;

    // The emulator allows every address, so this answers like the real server for one that nobody put on its list.
    await page.route('**/accounts:sendOobCode**', async (route) => {
        if (!(route.request().postDataJSON() as {continueUrl?: string}).continueUrl) return route.continue();

        refused += 1;

        return route.fulfill({status: 400, json: {error: {code: 400, message: 'UNAUTHORIZED_DOMAIN : Domain not allowlisted by project'}}});
    });
    await openAdministration(page, admin, 'Requests');
    await page.getByRole('button', {name: `Approve ${name}`}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Approve', exact: true}).click();
    await expect(page.getByText(`${name} is approved. The password email is on its way.`)).toBeVisible();
    expect(refused).toBe(1);
    // It throws when no email has arrived.
    await admin.choosePassword(email);
});

test('on a phone, the bar at the bottom leads to the overview, requests, customers, support and the menu', async ({page, admin}) => {
    await page.setViewportSize({width: 320, height: 700});
    await openAdministration(page, admin, 'Requests');
    // The tabs under the title have the same names.
    const bar = page.locator('.MuiBottomNavigation-root');
    const heading = (name: string) => page.getByRole('heading', {name, exact: true, level: 4});

    for (const [name, title] of [['Customers', 'Customers'], ['Overview', 'Administration'], ['Support', 'Support'], ['Requests', 'Requests']] as const) {
        const entry = bar.getByRole('button', {name: new RegExp(`^${name}(, \\d+ open)?$`)});

        await entry.click();
        await page.waitForURL(`**/administration/${name.toLowerCase()}`);
        await expect(heading(title)).toBeVisible();
        await expect(entry).toHaveClass(/Mui-selected/);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    }

    await expect(page.getByRole('button', {name: 'Open navigation'})).toHaveCount(0);
    await page.getByRole('button', {name: 'Menu', exact: true}).click();
    await page.getByRole('button', {name: 'Log Out'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
});

test('on a phone, cancel keeps a signup pending and declining removes only that request', async ({page, admin}) => {
    await page.setViewportSize({width: 360, height: 780});
    const name = uniqueName('Garden');
    const other = uniqueName('Terrace');
    await admin.requestAccount(name);
    await admin.requestAccount(other);
    await openAdministration(page, admin, 'Requests');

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
    await openAdministration(page, admin, 'Requests');
    await page.getByRole('button', {name: `Approve ${name}`}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Approve', exact: true}).click();
    await expect(page.getByText(`${name} is approved. The password email is on its way.`)).toBeVisible();
    await page.getByRole('button', {name: 'Not now'}).click();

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

    await tab(page, 'Customers').click();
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

test('the admin writes down a payment and takes a wrong one back', async ({page, admin, restaurant}) => {
    await openAdministration(page, admin, 'Customers');
    await page.getByPlaceholder('Search for organizations or owners').fill(restaurant.groupName);
    const row = page.getByRole('row').filter({hasText: restaurant.groupName});

    await expect(row).toContainText('Pending');
    await row.getByRole('button', {name: `Actions for ${restaurant.groupName}`}).click();
    await page.getByRole('menuitem', {name: 'Mark as paid'}).click();
    const payment = page.getByRole('dialog', {name: `Payment from ${restaurant.groupName}`});

    await payment.getByRole('combobox', {name: /Paid for/}).click();
    await page.getByRole('option', {name: '12 months'}).click();
    await expect(payment.getByRole('textbox', {name: 'Amount'})).toHaveValue('1499');
    await payment.getByRole('textbox', {name: 'Note'}).fill('Invoice 12');
    await payment.getByRole('button', {name: 'Mark as paid'}).click();
    await expect(page.getByText(`The payment of ${restaurant.groupName} is saved: €1,499 · 12 months.`)).toBeVisible();
    await expect(row).toContainText(/Paiduntil/);
    const [status, until] = await Promise.all([row.getByText('Paid', {exact: true}).boundingBox(), row.getByText(/^until/).boundingBox()]);

    expect(status!.y + status!.height).toBeLessThanOrEqual(until!.y);
    // Nothing to write down until the paid time is over.
    await row.getByRole('button', {name: `Actions for ${restaurant.groupName}`}).click();
    await expect(page.getByRole('menuitem', {name: 'Pause'})).toBeVisible();
    await expect(page.getByRole('menuitem', {name: 'Mark as paid'})).toHaveCount(0);

    // Still there after a reload.
    await page.goto(`/administration/customers/${restaurant.organizationId}/details`);
    const details = page.getByRole('dialog', {name: restaurant.groupName});

    await expect(details.getByText('Invoice 12')).toBeVisible();
    await details.getByRole('button', {name: /^Remove the payment/}).click();
    await page.getByRole('dialog', {name: 'Remove this payment?'}).getByRole('button', {name: 'Remove'}).click();
    await expect(details.getByText('Invoice 12')).toBeHidden();
    await expect(details.getByText('Pending')).toBeVisible();
    await details.getByRole('button', {name: 'Close', exact: true}).click();
    await expect(details).toBeHidden();
});

test('the buttons of a customer fit in one row, with Close wherever there is room', async ({page, admin, restaurant}) => {
    await restaurant.onTrial(10);
    await openAdministration(page, admin, 'Requests');
    await page.goto(`/administration/customers/${restaurant.organizationId}/details`);
    const details = page.getByRole('dialog', {name: restaurant.groupName});
    const names = ['Pause', 'Close', 'Extend trial', 'Activate plan'];

    for (const width of [1280, 600, 320]) {
        await page.setViewportSize({width, height: 800});
        const shown = width < 600 ? names.filter((name) => name !== 'Close') : names;
        const frame = (await details.boundingBox())!;
        let edge = frame.x;

        for (const name of names) await expect(details.getByRole('button', {name, exact: true})).toBeVisible({visible: shown.includes(name)});

        for (const name of shown) {
            const box = (await details.getByRole('button', {name, exact: true}).boundingBox())!;

            expect(box.x).toBeGreaterThanOrEqual(edge);
            edge = box.x + box.width;
        }
        expect(edge).toBeLessThanOrEqual(frame.x + frame.width);
    }
});

test('a deleted customer is gone with the whole team, and another customer notices nothing', async ({page, secondDevice: theirs, admin, restaurant, competitor}) => {
    const hostess = await restaurant.addMember({kind: 'hostess'});
    const eventId = await restaurant.addEvent();

    await restaurant.book('Ada Guest', {tableId: restaurant.tableId});
    await restaurant.book('Eve Guest', {eventId});
    await competitor.book('Carl Guest');
    await signInMember(theirs, hostess);
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();

    await openAdministration(page, admin, 'Customers');
    await page.getByPlaceholder('Search for organizations or owners').fill(restaurant.groupName);
    await page.getByRole('button', {name: `Actions for ${restaurant.groupName}`}).click();
    await page.getByRole('menuitem', {name: 'Delete'}).click();
    const dialog = page.getByRole('dialog', {name: `Delete ${restaurant.groupName}?`});

    await expect(dialog.getByRole('button', {name: 'Delete', exact: true})).toBeDisabled();
    await dialog.getByRole('textbox', {name: /to confirm/}).fill(restaurant.groupName);
    await dialog.getByRole('button', {name: 'Delete', exact: true}).click();
    await expect(page.getByText(`${restaurant.groupName} is deleted.`)).toBeVisible();
    await expect(page.getByRole('button', {name: `Actions for ${restaurant.groupName}`})).toHaveCount(0);

    expect(await restaurant.organization()).toBeUndefined();
    for (const collection of ['venues', 'floorMaps', 'events', 'reservations', 'guestProfiles', 'users', 'roles'] as const) {
        expect(await restaurant.stored(collection), collection).toEqual([]);
    }
    expect(await competitor.organization()).toBeDefined();
    expect(await competitor.stored('reservations')).toHaveLength(1);

    // The login still exists, but it leads nowhere.
    await theirs.reload();
    await expect(theirs.getByRole('button', {name: 'Log Out'})).toBeVisible();
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toHaveCount(0);
});
