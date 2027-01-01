import type {Page} from '@playwright/test';

import {expect, openMenu, signIn, signInMember, submitLogin, test} from './restaurant';

test('the free days begin with the first login of the owner, and a later login does not start them again', async ({page, secondDevice, newcomer}) => {
    expect((await newcomer.organization())?.trialStartedAt).toBeNull();
    await page.goto('/');
    await submitLogin(page, newcomer.email, newcomer.password);
    await page.waitForURL('**/onboarding');
    await expect.poll(async () => (await newcomer.organization())?.trialStartedAt).not.toBeNull();
    const {trialStartedAt} = (await newcomer.organization())!;

    expect(Math.abs(trialStartedAt.toMillis() - Date.now())).toBeLessThan(60_000);

    await newcomer.addVenue('First place');
    await signIn(secondDevice, newcomer, 'First place');
    await openMenu(secondDevice);
    await expect(secondDevice.getByText('Free trial: 30 days left')).toBeVisible();
    expect((await newcomer.organization())?.trialStartedAt).toEqual(trialStartedAt);
});

test('in the last week the owner is warned and led to the plans, and the team hears nothing of it', async ({page, secondDevice: theirs, restaurant}) => {
    await restaurant.onTrial(5);
    await signIn(page, restaurant);
    await expect(page.getByText('Your free trial ends in 5 days')).toBeVisible();
    await openMenu(page);
    await expect(page.getByText('Free trial: 5 days left')).toBeVisible();
    await page.getByRole('button', {name: 'Close menu'}).click();
    await page.getByRole('link', {name: 'See plans'}).click();
    await page.waitForURL('**/pricing');
    await expect(page.getByText('(5 days left)')).toBeVisible();

    await signInMember(theirs, await restaurant.addMember({kind: 'manager'}));
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();
    await openMenu(theirs);
    await expect(theirs.getByText(/free trial/i)).toHaveCount(0);
});

test('after the trial the owner requests a plan, and the team works again as soon as it is turned on', async ({page, secondDevice: theirs, restaurant, admin}) => {
    await restaurant.onTrial(-3);
    const hostess = await restaurant.addMember({kind: 'hostess'});

    await theirs.goto('/');
    await submitLogin(theirs, hostess.email, hostess.password);
    await expect(theirs.getByRole('heading', {name: 'The free trial has ended'})).toBeVisible();
    await expect(theirs.getByText('Ask the owner of your venue')).toBeVisible();

    await page.goto('/');
    await submitLogin(page, restaurant.email, restaurant.password);
    await expect(page.getByRole('heading', {name: 'Your free trial has ended'})).toBeVisible();
    await page.goto('/operations/reservations');
    await expect(page.getByRole('heading', {name: 'Your free trial has ended'})).toBeVisible();

    await page.getByRole('button', {name: /^Annual/}).click();
    await page.getByRole('button', {name: 'Choose Pro'}).click();
    const form = page.getByRole('dialog', {name: 'Request Pro'});

    await expect(form.getByText('€1,499 per year')).toBeVisible();
    await form.getByRole('textbox', {name: 'Where should we send the payment details?'}).fill('olga.private@example.com');
    await form.getByRole('textbox', {name: 'Anything we should know?'}).fill('We open in March');
    await form.getByRole('button', {name: 'Send request'}).click();
    await expect(page.getByText('We have your request for Pro')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Pro requested'})).toBeDisabled();
    expect(await restaurant.organization()).toMatchObject({status: 'trial', plan: null, requestedPlan: 'pro', billingPeriod: 'annual'});

    await page.getByRole('link', {name: 'Account'}).click();
    await expect(page.getByRole('heading', {name: 'Account', exact: true})).toBeVisible();
    await page.goBack();
    await page.getByRole('button', {name: 'Log Out'}).click();

    await submitLogin(page, admin.email, admin.password);
    await page.getByRole('row').filter({hasText: restaurant.groupName}).click();
    const details = page.getByRole('dialog', {name: restaurant.groupName}).filter({hasText: 'They use'});

    await expect(details.getByText('€1,499 / year')).toBeVisible();
    await expect(details.getByText('We open in March')).toBeVisible();
    await expect(details.getByText('1 venue · 2 users · 1 floor plan')).toBeVisible();
    await expect(details.getByRole('link', {name: 'Answer'})).toHaveAttribute('href', /^mailto:olga\.private@example\.com\?/);
    await details.getByRole('button', {name: 'Activate'}).click();
    await page.getByRole('dialog', {name: `Activate ${restaurant.groupName}`}).getByRole('button', {name: 'Activate plan'}).click();
    await expect(details).toBeHidden();

    // Nobody reloads anything at the venue.
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();
    await expect.poll(() => restaurant.organization()).toMatchObject({status: 'active', plan: 'pro', billingPeriod: 'annual', requestedPlan: null});
});

test('a pause stops a team in the middle of its work, and turning on again brings it back', async ({page, secondDevice: theirs, restaurant, admin}) => {
    await signInMember(theirs, await restaurant.addMember({kind: 'hostess'}));
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();

    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.waitForURL('**/administration/requests');
    await page.getByRole('button', {name: 'Customers'}).click();
    await page.getByPlaceholder('Search for organizations or owners').fill(restaurant.groupName);
    await page.getByRole('row', {name: new RegExp(restaurant.groupName)}).click();
    const details = page.getByRole('dialog', {name: restaurant.groupName});

    await details.getByRole('button', {name: 'Pause'}).click();
    await page.getByRole('dialog', {name: `Pause ${restaurant.groupName}?`}).getByRole('button', {name: 'Pause'}).click();
    await expect(page.getByText(`${restaurant.groupName} is paused for the whole team.`)).toBeInViewport();
    await expect(theirs.getByRole('heading', {name: 'TableTune is paused'})).toBeVisible();

    await details.getByRole('button', {name: 'Turn on'}).click();
    await page.getByRole('dialog', {name: `Turn on ${restaurant.groupName}?`}).getByRole('button', {name: 'Turn on'}).click();
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();
});

test('a paused owner can reach account and pricing but reservations stay locked when the admin cancels Turn on', async ({page, secondDevice: owner, restaurant, admin}) => {
    await signIn(owner, restaurant);
    await owner.setViewportSize({width: 360, height: 780});
    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.getByRole('button', {name: 'Customers'}).click();
    await page.getByPlaceholder('Search for organizations or owners').fill(restaurant.groupName);
    await page.getByRole('row', {name: new RegExp(restaurant.groupName)}).click();
    const details = page.getByRole('dialog', {name: restaurant.groupName});
    await details.getByRole('button', {name: 'Pause'}).click();
    await page.getByRole('dialog', {name: `Pause ${restaurant.groupName}?`}).getByRole('button', {name: 'Pause'}).click();

    const paused = owner.getByRole('heading', {name: 'Your organization is paused'});
    await expect(paused).toBeVisible();
    await owner.getByRole('link', {name: 'Account'}).click();
    await expect(owner.getByRole('heading', {name: 'Account', exact: true})).toBeVisible();
    await owner.goto('/pricing');
    await expect(owner.getByRole('heading', {name: 'Pricing', exact: true})).toBeVisible();
    await details.getByRole('button', {name: 'Turn on'}).click();
    const resume = page.getByRole('dialog', {name: `Turn on ${restaurant.groupName}?`});
    await resume.getByRole('button', {name: 'Cancel'}).click();
    await expect(resume).toBeHidden();
    await expect(details.getByText('Paused by you')).toBeVisible();
    await owner.goto('/operations/reservations');
    await expect(paused).toBeVisible();
    await expect(owner.getByRole('button', {name: /^Choose/})).toHaveCount(0);
    await owner.getByRole('button', {name: 'Log Out'}).click();
    await expect(owner.getByRole('button', {name: 'Log In'})).toBeVisible();
});

/** Fills in and sends the form that "Write to us" opens on the page of a locked organization. */
async function writeToUs(page: Page, text: string): Promise<void> {
    await page.getByRole('button', {name: 'Write to us'}).click();
    const form = page.getByRole('dialog', {name: 'Send a message'});

    await expect(form.getByRole('link', {name: /@/})).toHaveAttribute('href', /^mailto:/);
    await form.getByRole('textbox', {name: 'What would you like to know?'}).fill(text);
    await form.getByRole('textbox', {name: 'How can we reach you?'}).fill('olga.private@example.com');
    await form.getByRole('button', {name: 'Send message'}).click();
}

test('a paused owner writes to us from the page itself, and the admin reads it at once', async ({page: office, secondDevice: owner, restaurant, admin}) => {
    const text = `Why are we paused? ${restaurant.organizationId}`;

    await restaurant.pause();
    await office.goto('/');
    await submitLogin(office, admin.email, admin.password);
    await office.waitForURL('**/administration/requests');
    await office.getByRole('button', {name: /^Support/}).click();

    await owner.setViewportSize({width: 360, height: 780});
    await owner.goto('/');
    await submitLogin(owner, restaurant.email, restaurant.password);
    await writeToUs(owner, text);
    await expect(owner.getByText('Your message was sent. We will get back to you.')).toBeVisible();
    await expect(owner.getByRole('dialog')).toBeHidden();
    await expect(owner.getByRole('heading', {name: 'Your organization is paused'})).toBeVisible();

    const row = office.getByRole('row').filter({hasText: text});

    await expect(row).toContainText('New');
    await row.click();
    await expect(office.getByRole('dialog', {name: 'Olga Owner'}).getByRole('link', {name: 'Answer'})).toHaveAttribute('href', /^mailto:olga\.private@example\.com\?/);

    // Only one message every 5 minutes. What was written stays, next to another way to reach us.
    await writeToUs(owner, 'One more thing');
    const form = owner.getByRole('dialog', {name: 'Send a message'});

    await expect(form.getByRole('alert')).toContainText('one message every 5 minutes');
    await expect(form.getByRole('textbox', {name: 'What would you like to know?'})).toHaveValue('One more thing');
});

test('an owner whose trial ended before the setup can still write to us', async ({page, newcomer}) => {
    await newcomer.onTrial(-3);
    await page.goto('/');
    await submitLogin(page, newcomer.email, newcomer.password);
    await expect(page.getByRole('heading', {name: 'Your free trial has ended'})).toBeVisible();
    await writeToUs(page, `Can we have a few more days? ${newcomer.organizationId}`);
    await expect(page.getByText('Your message was sent. We will get back to you.')).toBeVisible();
});

test('an owner who logs in long after the approval still gets the whole trial and the roles for the team', async ({page, newcomer}) => {
    await newcomer.approvedDaysAgo(40);
    await page.goto('/');
    await submitLogin(page, newcomer.email, newcomer.password);
    await page.waitForURL('**/onboarding');
    await expect.poll(async () => (await newcomer.organization())?.trialStartedAt).not.toBeNull();
    // The rules refuse them until the trial has begun.
    await expect.poll(async () => (await newcomer.stored('roles')).length).toBe(3);
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the admin declines a plan and gives more days instead, and the owner is back in the app without a reload', async ({page, secondDevice: theirs, restaurant, admin}) => {
    await restaurant.onTrial(-3);
    await theirs.goto('/');
    await submitLogin(theirs, restaurant.email, restaurant.password);
    await theirs.getByRole('button', {name: 'Choose Pro'}).click();
    const form = theirs.getByRole('dialog', {name: 'Request Pro'});

    await form.getByRole('textbox', {name: 'Where should we send the payment details?'}).fill('olga@example.com');
    await form.getByRole('button', {name: 'Send request'}).click();
    await expect(theirs.getByRole('button', {name: 'Pro requested'})).toBeVisible();

    await page.goto('/');
    await submitLogin(page, admin.email, admin.password);
    await page.getByRole('button', {name: `Decline ${restaurant.groupName}`}).click();
    await page.getByRole('dialog', {name: `Decline the plan of ${restaurant.groupName}?`}).getByRole('button', {name: 'Decline'}).click();
    await expect(theirs.getByRole('button', {name: 'Choose Pro'})).toBeEnabled();
    await expect(theirs.getByRole('heading', {name: 'Your free trial has ended'})).toBeVisible();

    await page.getByRole('button', {name: 'Customers'}).click();
    await page.getByPlaceholder('Search for organizations or owners').fill(restaurant.groupName);
    await page.getByRole('row', {name: new RegExp(restaurant.groupName)}).click();
    await page.getByRole('dialog', {name: restaurant.groupName}).getByRole('button', {name: 'Extend trial'}).click();
    const extend = page.getByRole('dialog', {name: `Extend the trial of ${restaurant.groupName}?`});

    const days = extend.getByLabel('Extra days');
    await days.fill('366');
    await extend.getByRole('button', {name: 'Extend trial'}).click();
    await expect(days).toHaveAccessibleDescription('Enter a number from 1 to 365');
    await expect(theirs.getByRole('heading', {name: 'Your free trial has ended'})).toBeVisible();
    await days.fill('5');
    await expect(days).toHaveAccessibleDescription(/^New end: /);
    await extend.getByRole('button', {name: 'Extend trial'}).click();
    // The day on which the trial had ended is given back too.
    await expect(theirs.getByText('Your free trial ends in 6 days')).toBeVisible();
});
