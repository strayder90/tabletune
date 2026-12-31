import {expect, test, type Page} from '@playwright/test';

import {arriveAtWork} from '../e2e/restaurant';
import {seed, type Size} from './fixtures';
import {close, Stopwatch, venueChoice} from './page';

/**
 * What a person does while a page still loads over a slow connection, and what they look at in the end: the page, an error
 * with Retry, or a loader that never stops. Only the last one is a failure. The times are for reading, not for comparing.
 */
const size = (process.env.PERF_SIZE ?? 'L') as Size;
const PREVIEW = '[aria-label^="Floor preview"]';
const LIST = '[data-testid=reservation-card]';
const HOURS = '[aria-label="Reservations of the day"] button';
/** Longer than a silent listener (5 s) and a plain read (20 s) with its second try together. */
const LIMIT_MS = 100_000;
const BYTES_PER_SECOND = {'slow 4G': 204_800, 'half of slow 4G': 102_400};

type Line = (isUp: boolean) => Promise<unknown>;

const goTo = (page: Page, name: string) => page.getByRole('button', {name, exact: true}).last().click({timeout: 60_000});
const SCENES: Record<string, {path: string; sight: string; act: (page: Page, line: Line) => Promise<unknown>}> = {
    'only waits': {path: '/operations/schedule', sight: HOURS, act: () => Promise.resolve()},
    'goes to the reservations while the dashboard loads': {path: '/dashboard', sight: LIST, act: async (page) => {
        await page.waitForTimeout(4_000);
        await goTo(page, 'Reservations');
    }},
    'goes there and back twice': {path: '/dashboard', sight: PREVIEW, act: async (page) => {
        for (const name of ['Reservations', 'Overview', 'Reservations', 'Overview']) {
            await page.waitForTimeout(name === 'Overview' ? 1_500 : 3_000);
            await goTo(page, name);
        }
    }},
    'reloads the floor after five seconds': {path: '/operations/reservations/floor', sight: 'canvas', act: async (page) => {
        await page.waitForTimeout(5_000);
        await page.reload({waitUntil: 'commit'});
    }},
    'loses the connection for eight seconds': {path: '/operations/schedule', sight: HOURS, act: async (page, line) => {
        await page.waitForTimeout(6_000);
        await line(false);
        await page.waitForTimeout(8_000);
        await line(true);
    }},
};

for (const [speed, downloadThroughput] of Object.entries(BYTES_PER_SECOND)) test(`${size} over ${speed}`, async ({browser}) => {
    const restaurant = await seed(size);
    const endless: string[] = [];

    for (const [scene, {path, sight, act}] of Object.entries(SCENES)) {
        const context = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
        const page = await context.newPage();
        const network = await context.newCDPSession(page);
        const line: Line = (isUp) => network.send('Network.emulateNetworkConditions', {offline: !isUp, latency: 150, downloadThroughput, uploadThroughput: 96_000});

        // The build for measurements does not start without it.
        await Stopwatch.on(page, `${size} `);
        await page.goto('/');
        await page.getByRole('textbox', {name: 'Email Address'}).fill(restaurant.email);
        await page.getByRole('textbox', {name: 'Password'}).fill(restaurant.password);
        await page.getByRole('button', {name: 'Log In'}).click();
        await venueChoice(page, true).click();
        await arriveAtWork(page);
        await network.send('Network.enable');
        await line(true);
        await page.goto(path, {waitUntil: 'commit'});
        const start = Date.now();

        await act(page, line);
        const isThere = await page.locator(sight).first().waitFor({timeout: LIMIT_MS}).then(() => true, () => false);
        const seconds = ((Date.now() - start) / 1_000).toFixed(1);
        const hasRetry = !isThere && await page.getByRole('button', {name: 'Retry'}).count() > 0;

        if (!isThere && !hasRetry) endless.push(scene);
        console.log(`| ${size} | ${speed} | ${scene} | ${isThere ? `the page after ${seconds} s` : hasRetry ? 'an error with Retry' : 'NOTHING BUT A LOADER'} |`);
        await line(true);
        await close(page);
    }
    expect(endless).toEqual([]);
});
