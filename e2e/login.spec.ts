import {chooseVenue, expect, signIn, submitLogin, test} from './restaurant';

test('only the right password lets the owner in, and a reload does not ask again', async ({page, restaurant}) => {
    await page.goto('/operations/reservations');
    await submitLogin(page, restaurant.email, 'not the password');
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', {name: 'Log In'})).toBeVisible();

    await submitLogin(page, restaurant.email, restaurant.password);
    await chooseVenue(page);
    await page.goto('/operations/reservations');
    await expect(page.getByRole('heading', {name: 'Reservations'})).toBeVisible();
    await expect(page).toHaveURL(/\/operations\/reservations/);
});

test('the white logo can be seen on the light theme too', async ({page}) => {
    await page.addInitScript(() => localStorage.setItem('tabletune.theme', 'light'));
    await page.goto('/');
    await expect(page.getByRole('img', {name: 'Logo'})).toBeVisible();
    // The picture itself is white.
    await expect(page.locator('.MuiAvatar-root')).toHaveCSS('filter', 'invert(1)');
});

test('an old saved login cannot start Firestore reads while Firebase is still checking the session', async ({page, restaurant}) => {
    await signIn(page, restaurant);
    await page.evaluate(() => {
        localStorage.setItem('persist:authentication', JSON.stringify({
            isAuthenticated: 'true', authInitialized: 'true', user: JSON.stringify({uid: 'previous-account'}),
        }));
    });

    // Close the authenticated dashboard before counting requests. Its outstanding listener traffic can
    // overlap navigation. The browser keeps the same Firebase session and the stale persisted login.
    await page.goto('about:blank');

    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const reads: string[] = [];

    await page.route(/accounts:lookup/, async route => {
        await pending;
        await route.continue();
    });
    page.on('request', request => {
        if (new URL(request.url()).port === '8080') reads.push(request.method());
    });

    const checking = page.waitForRequest(request => request.url().includes('accounts:lookup') && request.method() === 'POST');
    try {
        await page.goto('/venues', {waitUntil: 'domcontentloaded'});
        await checking;
        await expect(page.getByRole('progressbar', {name: 'Loading'})).toBeVisible();
        await expect(page.getByRole('button', {name: 'Add Venue'})).toHaveCount(0);
        expect(reads).toEqual([]);
    } finally {
        release();
    }

    await expect(page.getByRole('button', {name: 'Add Venue'})).toBeVisible();
    expect(reads.length).toBeGreaterThan(0);
});
