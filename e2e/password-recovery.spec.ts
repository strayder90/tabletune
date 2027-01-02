import {readFile} from 'node:fs/promises';

import {getPasswordResetCode} from './organization';
import {arriveAtWork, choosePasswordFromEmail, chooseVenue, expect, submitLogin, test} from './restaurant';

const emailBackground = 'https://tabletuneio.web.app/tabletune-email-background.jpg';

test('a forgotten password can be replaced via the emulator email and the old password stops working', async ({page, restaurant}) => {
    const password = 'TableTune!2027Pa';
    const requests: string[] = [];

    page.on('request', (request) => {
        if (request.method() === 'POST' && request.url().includes('accounts:sendOobCode')) {
            requests.push(request.postDataJSON().continueUrl);
        }
    });
    await page.goto('/');
    await page.getByRole('link', {name: 'Forgot password?'}).click();
    const email = page.getByRole('textbox', {name: 'Email Address'});
    const send = page.getByRole('button', {name: 'Send reset link'});

    await email.fill('incorrect');
    await send.click();
    await expect(page.getByText('Enter a valid email address')).toBeVisible();
    expect(requests).toEqual([]);
    await email.fill(restaurant.email);
    await send.click();
    await expect(page.getByRole('status')).toContainText('If this email is eligible');
    const continueUrl = new URL('/?flow=recovery', page.url()).href;

    expect(requests).toEqual([continueUrl]);
    const oobCode = await getPasswordResetCode(restaurant.email);
    const query = new URLSearchParams({mode: 'resetPassword', oobCode, continueUrl});

    await page.goto('/auth/action?' + query.toString());
    await expect(page.getByRole('main').getByTestId('curved-backdrop')).toBeVisible();
    await page.getByLabel(/^New password/i).fill(password);
    await page.getByLabel(/^Confirm password/i).fill(password);
    await page.getByRole('button', {name: 'Reset password', exact: true}).click();
    await expect(page.getByText('Password successfully reset!')).toBeVisible();
    await page.getByText('Continue to login', {exact: true}).click();
    await submitLogin(page, restaurant.email, restaurant.password);
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
    await submitLogin(page, restaurant.email, password);
    await chooseVenue(page);
});

test('a team member gets back in alone, without asking the owner or losing the role', async ({page, restaurant}) => {
    const member = await restaurant.addMember({kind: 'hostess'});
    const password = 'TableTune!2027Pa';

    await page.goto('/?forgot=1');
    await expect(page.getByText('Enter your account email and we\'ll send you a secure password reset link.')).toBeVisible();
    await page.getByRole('textbox', {name: 'Email Address'}).fill(member.email);
    await page.getByRole('button', {name: 'Send reset link'}).click();
    await expect(page.getByRole('status')).toContainText('If this email is eligible');
    await choosePasswordFromEmail(page, member.email, password, 'recovery');
    await submitLogin(page, member.email, member.password);
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
    await submitLogin(page, member.email, password);
    await arriveAtWork(page);
    expect((await restaurant.stored('users')).find(({id}) => id === member.id)).toMatchObject({role: 'hostess', roleId: member.roleId, isActive: true});
});

test('a new customer with an expired link gets another one and still creates the first password', async ({page, restaurant}) => {
    const password = 'Table!27';
    const onboarding = (oobCode: string, continueUrl: string) =>
        page.goto('/auth/action?' + new URLSearchParams({mode: 'resetPassword', oobCode, continueUrl}).toString());

    await page.setViewportSize({width: 390, height: 844});
    await page.goto('/');
    await onboarding('expired', new URL('/welcome?flow=onboarding', page.url()).href);
    await expect(page.getByRole('alert')).toContainText('expired');
    await page.getByRole('link', {name: 'Request a new password link'}).click();
    await expect(page.getByRole('heading', {name: 'Get a new password link'})).toBeVisible();
    await page.getByRole('textbox', {name: 'Email Address'}).fill(restaurant.email);
    const sent = page.waitForRequest(/accounts:sendOobCode/);

    await page.getByRole('button', {name: 'Send reset link'}).click();
    const {continueUrl} = (await sent).postDataJSON() as {continueUrl: string};

    await expect(page.getByRole('status')).toContainText('If this email is eligible');
    await onboarding(await getPasswordResetCode(restaurant.email), continueUrl);
    await expect(page.getByRole('heading', {name: 'Create your password'})).toBeVisible();
    const create = page.getByRole('button', {name: 'Create password'});

    await page.getByLabel(/^New password/i).fill(password.slice(0, 7));
    await page.getByLabel(/^Confirm password/i).fill(password.slice(0, 7));
    await expect(create).toBeDisabled();
    await page.getByLabel(/^New password/i).fill(password);
    await page.getByLabel(/^Confirm password/i).fill(password);
    await create.click();
    await expect(page.getByRole('button', {name: 'Install TableTune'})).toBeVisible();
    await page.getByRole('link', {name: 'Continue to login'}).click();
    await page.setViewportSize({width: 1280, height: 800});
    await submitLogin(page, restaurant.email, password);
    await chooseVenue(page);
});

test('phone recovery keeps the email after a failed request and gives no account hints on retry or resend', async ({page, restaurant}) => {
    await page.setViewportSize({width: 360, height: 740});
    await page.goto('/?forgot=1&continueUrl=https://example.invalid');
    await expect(page.getByRole('heading', {name: 'Forgot your password?'})).toHaveCSS('text-align', 'center');
    const curves = page.getByTestId('curved-backdrop');

    expect(await curves.boundingBox()).toEqual({x: 0, y: 0, width: 360, height: 740});
    const email = page.getByRole('textbox', {name: 'Email Address'});
    const send = page.getByRole('button', {name: 'Send reset link'});
    const missing = 'missing-' + restaurant.email;

    await email.fill(missing);
    await page.route(/accounts:sendOobCode/, (route) => route.abort(), {times: 1});
    await send.click();
    await expect(page.getByRole('alert')).toContainText('We couldn’t confirm the request');
    await expect(email).toHaveValue(missing);
    await send.click();
    const notice = page.getByRole('status');

    await expect(notice).toContainText('If this email is eligible');
    const anonymous = await notice.innerText();

    await email.fill(restaurant.email);
    await send.click();
    await expect(notice).toHaveText(anonymous);
    const original = await getPasswordResetCode(restaurant.email);

    await page.getByRole('button', {name: 'Resend reset link'}).click();
    await expect.poll(async () => (await getPasswordResetCode(restaurant.email)) !== original).toBe(true);
    await expect(notice).toHaveText(anonymous);
    await page.getByRole('link', {name: 'Back to login'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    expect(await curves.boundingBox()).toEqual({x: 0, y: 0, width: 360, height: 740});
});

test('the password email fills phones, centers on desktop and scrolls on short screens', async ({page}) => {
    const template = await readFile('email-templates/universal-password.html', 'utf8');
    const link = 'http://localhost:5174/auth/action?oobCode=' + 'x'.repeat(150);

    await page.route('https://tabletuneio.web.app/tabletune-logo-email.png', route =>
        route.fulfill({path: 'public/tabletune-logo-email.png', contentType: 'image/png'}));
    await page.route(emailBackground, route =>
        route.fulfill({path: 'public/tabletune-email-background.jpg', contentType: 'image/jpeg'}));
    const backgroundLoads = page.waitForResponse(emailBackground);

    await page.setViewportSize({width: 440, height: 956});
    await page.setContent('<!doctype html><body style="margin:0">' +
        template.replaceAll('%EMAIL%', 'alex@example.com').replaceAll('%LINK%', link) + '</body>');
    const card = page.locator('table table').first();
    const background = page.locator('body > table');

    // The solid color stays readable when a mail app blocks images.
    await expect(background).toHaveAttribute('bgcolor', '#0b0e16');
    await expect(background).toHaveCSS('background-color', 'rgb(11, 14, 22)');
    await expect(background).toHaveCSS('background-size', '100% 100%');
    expect((await backgroundLoads).headers()['content-type']).toBe('image/jpeg');
    expect(await background.boundingBox()).toEqual({x: 0, y: 0, width: 440, height: 956});
    await expect(card).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(card).toHaveCSS('background-image', 'none');
    await expect(card).toHaveCSS('border-radius', '0px');
    expect(await card.boundingBox()).toEqual({x: 0, y: 0, width: 440, height: 956});
    const logo = card.locator('img');
    const wordmark = page.getByText('TableTune', {exact: true});

    expect(await logo.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBe(192);
    const left = await logo.evaluate(el => el.getBoundingClientRect().left);
    const right = await wordmark.evaluate(el => el.getBoundingClientRect().right);

    expect(Math.abs(left + right - 440)).toBeLessThan(2);
    await page.setViewportSize({width: 390, height: 844});
    expect(await card.boundingBox()).toEqual({x: 0, y: 0, width: 390, height: 844});
    await page.setViewportSize({width: 1280, height: 900});
    await expect(card).toHaveCSS('border-radius', '16px');
    await expect(card).toHaveCSS('background-color', 'rgb(22, 29, 42)');
    const bounds = await card.evaluate(el => el.getBoundingClientRect().toJSON());

    expect(bounds.width).toBe(560);
    expect(Math.abs(bounds.top - (900 - bounds.bottom))).toBeLessThan(2);
    expect(bounds.left).toBe(360);
    await page.setViewportSize({width: 320, height: 480});
    await logo.evaluate(el => el.remove());
    await expect(wordmark).toBeVisible();
    await expect(page.getByRole('heading', {name: 'Set your password'})).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const support = page.getByRole('link', {name: 'Contact support'});

    await support.scrollIntoViewIfNeeded();
    await expect(support).toBeInViewport();
    const emailButton = page.getByRole('link', {name: /Set my password/});

    await expect(emailButton).toHaveAttribute('href', link);
    const buttonGradient = await emailButton.evaluate(el => getComputedStyle(el.closest('td')!).backgroundImage);
    await page.setViewportSize({width: 440, height: 956});
    await page.goto('/auth/action');
    const request = page.getByRole('link', {name: 'Request a new password link'});

    await expect(request).toHaveCSS('background-image', buttonGradient);
    await request.click();
    await expect(page.getByRole('heading', {name: 'Forgot your password?'})).toBeVisible();
});
