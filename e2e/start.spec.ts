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
