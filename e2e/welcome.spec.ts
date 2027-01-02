import type {Locator} from '@playwright/test';

import {test, expect} from './restaurant';

/** On a phone a step is the whole screen, and on a computer a card with space around it. */
async function expectToFillPhones(surface: Locator, width: number): Promise<void> {
    const wholeScreen = {x: 0, y: 0, width, height: 900};

    if (width < 600) await expect.poll(() => surface.boundingBox()).toEqual(wholeScreen);
    else expect((await surface.boundingBox())!.width).toBeLessThan(600);
}

for (const width of [320, 390, 1280]) {
    test.describe('welcome viewport ' + width, () => {
    test.use({
        viewport: {width, height: 900},
        ...(width < 600 ? {userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'} : {}),
    });
    test('public welcome completes without a login at ' + width + 'px', async ({page}) => {
        const card = page.getByRole('main').locator('> div');

        await page.goto('/welcome');
        await expect(page.getByRole('heading', {name: 'Welcome to Table Tune'})).toBeVisible();
        await expectToFillPhones(card, width);
        await expect(page.getByRole('img', {name: 'TableTune'})).toHaveJSProperty('complete', true);
        await expect(page.getByRole('img', {name: 'TableTune'})).not.toHaveJSProperty('naturalWidth', 0);
        await expect(page.getByRole('main').getByTestId('curved-backdrop')).toBeVisible();
        await expect(page.getByRole('link', {name: 'Need help? Contact support'})).toHaveAttribute('href', /^mailto:/);
        await page.screenshot({path: test.info().outputPath('welcome-' + width + '.png')});
        // The corner holds nothing but the background.
        const corner = () => page.screenshot({clip: {x: 0, y: 0, width: 300, height: 300}});
        const before = await corner();

        await page.getByRole('button', {name: 'Get started'}).click();
        await expect(page.getByRole('button', {name: 'I have added it'})).toBeVisible();
        await expect(card).toBeHidden();
        if (width > 600) await expect.poll(async () => before.equals(await corner())).toBe(true);
        await expect(page.getByRole('tab', {name: width < 600 ? 'iPhone & iPad' : 'Desktop', selected: true})).toBeVisible();
        await expect(page.getByRole('link', {name: 'Continue to login'})).toBeInViewport();
        const guide = page.getByRole('dialog', {name: 'Install TableTune'});

        await expectToFillPhones(guide, width);
        // The curves belong to what fills the screen. On a computer that is the page behind the guide.
        await expect(guide.getByTestId('curved-backdrop')).toBeVisible({visible: width < 600});
        await page.screenshot({path: test.info().outputPath('install-' + width + '.png')});
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.getByRole('button', {name: 'I have added it'}).click();
        await expect(page.getByRole('heading', {name: 'You are ready'})).toBeVisible();
        await expectToFillPhones(card, width);
        await expect(page.getByRole('link', {name: 'Need help? Contact support'})).toBeVisible();
        await page.screenshot({path: test.info().outputPath('ready-' + width + '.png')});
        await page.getByRole('link', {name: 'Log in here instead'}).click();
        await expect(page.getByRole('textbox', {name: 'Email Address'})).toBeVisible();
        await expect(page).toHaveURL('/');
    });
    });
}

test.describe('welcome from an email app', () => {
    test.use({userAgent: 'Mozilla/5.0 Android Gmail', viewport: {width: 390, height: 844}});

    test('copies the page link and keeps the ordinary install steps available', async ({page, context}) => {
        await context.grantPermissions(['clipboard-read', 'clipboard-write']);
        await page.goto('/welcome');
        await page.getByRole('button', {name: 'Get started'}).click();
        await expect(page.getByText(/Open this page in Chrome/)).toBeVisible();
        await page.getByRole('button', {name: 'Copy install link'}).click();
        await expect(page.getByRole('button', {name: 'Copied'})).toBeVisible();
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url() + '?install=1');
        await page.getByRole('button', {name: 'I have added it'}).click();
        await expect(page.getByRole('heading', {name: 'You are ready'})).toBeVisible();
    });
});

test('a saved browser installation prompt can complete the welcome flow', async ({page}) => {
    await page.addInitScript(() => {
        window.addEventListener('load', () => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', {cancelable: true}), {
            prompt: () => Promise.resolve(),
            userChoice: Promise.resolve({outcome: 'accepted'}),
        })));
    });
    await page.goto('/welcome');
    await page.getByRole('button', {name: 'Get started'}).click();
    await expect(page.getByText('Your browser asks once. Confirm with “Install”.')).toBeVisible();
    await page.getByRole('button', {name: 'Install TableTune'}).click();
    await expect(page.getByRole('heading', {name: 'You are ready'})).toBeVisible();
});
