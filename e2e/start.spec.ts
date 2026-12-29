import {arriveAtWork, expect, signIn, test} from './restaurant';

const DARK = 'rgb(18, 22, 31)';
const LIGHT = 'rgb(245, 247, 252)';

test('a loader is on the screen before the app has loaded, in the colours of the chosen theme', async ({page}) => {
    // The code of the app never arrives, as on a very slow connection.
    await page.route(/\.(js|tsx)(\?|$)/, () => undefined);
    await page.goto('/', {waitUntil: 'commit'});
    const loader = page.getByRole('progressbar', {name: 'Loading'});

    await expect(loader).toBeInViewport();
    await expect(loader).toHaveCSS('background-color', DARK);

    await page.evaluate(() => { localStorage.setItem('tabletune.theme', 'light'); });
    await page.reload({waitUntil: 'commit'});
    await expect(loader).toHaveCSS('background-color', LIGHT);
});

test('the start needs nothing from Google, and the home screen icon leads a signed-in person to work without the login form', async ({page, restaurant}) => {
    const requests: string[] = [];

    await signIn(page, restaurant);
    page.on('request', (request) => requests.push(request.url()));
    await page.goto('/');
    await arriveAtWork(page);

    // Letters beyond English have a file of their own, which the browser fetches only for a text that has them.
    const fonts = await page.evaluate(async () => {
        const files = await Promise.all(['Ana 5 €', 'Šećer', 'Ана'].map((text) => document.fonts.load('700 16px Roboto', text)));

        return files.map((faces) => faces.filter(({status}) => status === 'loaded').length);
    });

    expect(fonts).toEqual([1, 2, 2]);
    expect(requests.filter((url) => url.includes('LoginForm'))).toEqual([]);
    expect(requests.filter((url) => /fonts\.(googleapis|gstatic)\.com/.test(url))).toEqual([]);
});

test('on a phone the heading is there before the app, but only where somebody was signed in, and the app draws the same one', async ({page, restaurant}) => {
    const code = /\.(js|tsx)(\?|$)/;
    const early = page.locator('#start-heading');

    await page.setViewportSize({width: 390, height: 844});
    // The code of the app never arrives, as on a very slow connection.
    await page.route(code, () => undefined);
    await page.goto('/venues', {waitUntil: 'commit'});
    await expect(page.getByRole('progressbar', {name: 'Loading'})).toBeInViewport();
    await expect(early).toHaveCount(0);

    await page.unroute(code);
    await page.setViewportSize({width: 1280, height: 800});
    await signIn(page, restaurant);
    await page.setViewportSize({width: 390, height: 844});
    await page.route(code, () => undefined);

    const texts: Record<string, string[]> = {};

    for (const path of ['/venues', '/dashboard']) {
        await page.goto(path, {waitUntil: 'commit'});
        await expect(early).toBeInViewport();
        texts[path] = await early.locator('b, span').allTextContents();
    }

    // Now the code arrives, but Firebase does not answer yet.
    await page.unroute(code);
    await page.route(/accounts:lookup/, () => undefined);

    for (const path of ['/venues', '/dashboard']) {
        await page.goto(path, {waitUntil: 'commit'});
        await expect(early).toHaveCount(0);

        for (const text of texts[path] ?? []) await expect(page.getByText(text, {exact: true})).toBeInViewport();
    }
});
