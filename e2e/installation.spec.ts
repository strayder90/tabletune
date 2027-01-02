import {arriveAtWork, expect, submitLogin, test} from './restaurant';

test.describe('Android installation', () => {
    test.use({userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36',
        viewport: {width: 390, height: 844}});

    test('a dismissed browser prompt is consumed once and leaves manual installation available', async ({page, restaurant}) => {
        await page.goto('/');
        await submitLogin(page, restaurant.email, restaurant.password);
        await page.getByRole('button', {name: 'Choose Venue'}).click();
        await arriveAtWork(page);
        await page.goto('/admin/settings');
        await page.getByRole('button', {name: 'Install TableTune'}).click();
        const dialog = page.getByRole('dialog', {name: 'Install TableTune'});

        await expect(dialog.getByText(/Open the Chrome menu/)).toBeVisible();
        // Headless Chromium has no OS installation UI. Dispatch its one-use event and observe the user gesture.
        let calls = 0;

        await page.exposeFunction('requestInstallation', () => { calls += 1; });
        await page.evaluate(() => {
            window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', {cancelable: true}), {
                prompt: () => (window as Window & {requestInstallation?: () => Promise<void>}).requestInstallation?.(),
                userChoice: Promise.resolve({outcome: 'dismissed'}),
            }));
        });
        const install = dialog.getByRole('button', {name: 'Install TableTune'});

        await expect(install).toBeVisible();
        await dialog.getByRole('tab', {name: 'Desktop'}).click();
        await expect(install).toHaveCount(0);
        await expect(dialog.getByText('Find the install icon')).toBeVisible();
        await dialog.getByRole('tab', {name: 'Android'}).click();
        await expect(install).toBeVisible();
        expect(calls).toBe(0);
        await install.click();
        await expect(dialog.getByText(/Installation was not completed/)).toBeVisible();
        await expect(install).toHaveCount(0);
        expect(calls).toBe(1);
        await dialog.getByRole('button', {name: 'Got it'}).click();
        await page.getByRole('button', {name: 'Install TableTune'}).click();
        await expect(dialog.getByText(/Open the Chrome menu/)).toBeVisible();
        await expect(install).toHaveCount(0);
    });
});

test.describe('mobile installation', () => {
    test.use({userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1',
        viewport: {width: 320, height: 640}, reducedMotion: 'reduce'});

    test('settings opens the manual tutorial without autoplay or leaving the signed-in session', async ({page, restaurant}) => {
        await page.goto('/');
        await submitLogin(page, restaurant.email, restaurant.password);
        await page.getByRole('button', {name: 'Choose Venue'}).click();
        await arriveAtWork(page);
        await page.goto('/admin/settings');
        await page.getByRole('button', {name: 'Install TableTune'}).click();
        const dialog = page.getByRole('dialog', {name: 'Install TableTune'});

        await expect(dialog.getByRole('tab', {name: 'iPhone & iPad', selected: true})).toBeVisible();
        await expect(dialog.getByText('Tap Share in Safari')).toBeVisible();
        expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
        await expect(dialog.getByRole('link', {name: 'Continue to login'})).toHaveCount(0);
        await expect(dialog.getByRole('button', {name: 'Pause tutorial'})).toHaveCount(0);
        for (const instruction of ['Choose Add to Home Screen', 'Turn on Open as Web App', 'Find TableTune on your Home Screen']) {
            await dialog.getByRole('button', {name: 'Next instruction'}).click();
            await expect(dialog.getByText(instruction)).toBeVisible();
        }
        await dialog.getByRole('button', {name: 'Got it'}).click();
        await expect(dialog).toHaveCount(0);
        await expect(page).toHaveURL(/\/admin\/settings$/);
    });
});

test('desktop handoff opens a clean guide, supports keyboard switching and keeps private state out of the QR', async ({page}) => {
    await page.goto('/welcome?install=1&from=private#discard');
    const dialog = page.getByRole('dialog', {name: 'Install TableTune'});
    const desktop = dialog.getByRole('tab', {name: 'Desktop'});
    const qr = dialog.getByRole('link', {name: /QR code/});

    await expect(desktop).toHaveAttribute('aria-selected', 'true');
    await expect(qr).toHaveAttribute('href', new URL('/welcome?install=1', page.url()).href);
    await expect(dialog.getByTestId('curved-backdrop')).toBeHidden();
    const image = qr.getByRole('img');

    await expect(image).toHaveAttribute('src', '/install-test.svg');
    await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await dialog.getByRole('button', {name: 'Pause tutorial'}).click();
    await desktop.press('ArrowLeft');
    await expect(dialog.getByRole('tab', {name: 'Android', selected: true})).toBeVisible();
    await expect(dialog.getByText('Choose Add to Home screen', {exact: true})).toBeVisible({timeout: 6500});
    await dialog.getByRole('button', {name: 'Next instruction'}).click();
    await expect(dialog.getByText('Confirm with Install')).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Play tutorial'})).toBeVisible();
    await dialog.getByRole('tab', {name: 'iPhone & iPad'}).click();
    await expect(dialog.getByText('Tap Share in Safari')).toBeVisible();
    await qr.click();
    await expect(page).toHaveURL(/\/welcome\?install=1$/);
    await expect(desktop).toHaveAttribute('aria-selected', 'true');
    await dialog.getByRole('link', {name: 'Continue to login'}).click();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();
});

test('a failed QR image still lets the visitor copy a clean setup link', async ({page, context}) => {
    await context.grantPermissions(['clipboard-write', 'clipboard-read']);
    await page.route('**/install-test.svg', route => route.abort());
    await page.goto('/welcome?install=1&from=private');
    await page.getByRole('button', {name: 'Copy install link'}).click();
    await expect(page.getByText('Copied', {exact: true})).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL('/welcome?install=1', page.url()).href);
});

test.describe('mobile dashboard reminder', () => {
    test.use({userAgent: 'Android Chrome Mobile', viewport: {width: 390, height: 844}});
    test('opens the same tabs and returns to work without logging out', async ({page, restaurant}) => {
        await page.goto('/');
        await submitLogin(page, restaurant.email, restaurant.password);
        await page.getByRole('button', {name: 'Choose Venue'}).click();
        await arriveAtWork(page);
        const reminder = page.getByRole('button', {name: 'Install TableTune'});

        await expect(reminder).toBeVisible({timeout: 20000});
        await reminder.click();
        await expect(page.getByRole('tab', {name: 'Android', selected: true})).toBeVisible();
        await page.getByRole('tab', {name: 'Desktop'}).click();
        await expect(page.getByText('Find the install icon')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(reminder).toHaveCount(0);
        await expect(page).toHaveURL(/\/dashboard$/);
    });
});
