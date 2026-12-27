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
    await page.waitForURL('**/admin/settings/pricing');
    await expect(page.getByText('(5 days left)')).toBeVisible();

    await signInMember(theirs, await restaurant.addMember({kind: 'manager'}));
    await expect(theirs.getByRole('heading', {name: 'Overview'})).toBeVisible();
    await openMenu(theirs);
    await expect(theirs.getByText(/free trial/i)).toHaveCount(0);
});
