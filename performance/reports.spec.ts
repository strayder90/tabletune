import {expect, test} from '@playwright/test';

import {arriveAtWork, signIn} from '../e2e/restaurant';
import {openRestaurant} from '../e2e/organization';
import {REPORTS, seedYearsOfEvents} from './fixtures';
import {close, Stopwatch, type Sight} from './page';

const samples = Number(process.env.PERF_SAMPLES || 20);
const few = Math.max(2, Math.ceil(samples / 5));
/** The layout of a computer in both cases, because a phone hides the total that is compared here. */
const isSlow = process.env.PERF_PROFILE === 'mobile';
const DAY = 24 * 3_600_000;

/** What `count` days back from today is called one or more years ago, as a number of days. */
function daysSince(yearsAgo: number): number {
    const today = new Date();
    const then = new Date(today);

    then.setUTCFullYear(today.getUTCFullYear() - yearsAgo);

    return Math.round((today.getTime() - then.getTime()) / DAY);
}

test('reports of a week, a year and three years', async ({browser}) => {
    const r = await openRestaurant();
    const perDay = await seedYearsOfEvents(r);
    const madeWithin = (days: number) => [...perDay].reduce((sum, [daysAgo, count]) => daysAgo <= days ? sum + count : sum, 0);
    const total = (count: number): Sight => ({css: '[data-testid=analytics-total-value]', text: `^${count}$`});
    const drawn: Sight[] = [{settled: true}, {css: 'h6', text: 'Team Performance'}, {css: '.MuiChartsSurface-root', atLeast: 3}];
    // Everything here is in UTC, the venue, the browser and the bookings.
    const page = await (await browser.newContext({viewport: {width: 1440, height: 900}, timezoneId: 'UTC'})).newPage();
    const watch = await Stopwatch.on(page, isSlow ? 'reports, processor of a phone: ' : 'reports, computer: ', isSlow ? 4 : 1);
    const daysThisWeek = (new Date().getUTCDay() + 6) % 7;

    process.stdout.write(`  ${REPORTS.weeks * REPORTS.perEvent} event bookings, ${madeWithin(daysSince(1))} of them made within a year\n`);
    await signIn(page, r);
    await arriveAtWork(page);

    for (let round = 0; round <= few; round++) {
        watch.isWarmingUp = round === 0;
        if (!await watch.open('this week', '/analytics', [...drawn, total(madeWithin(daysThisWeek))])) break;
        await page.getByRole('combobox', {name: 'Date range'}).click();
        await page.getByRole('option', {name: 'Custom range'}).click();
        await watch.wait([...drawn, total(madeWithin(0))]);
        const year = page.getByRole('group', {name: 'Start date'}).getByRole('spinbutton', {name: 'Year'});

        await year.click();
        for (const years of [1, 2, 3]) {
            await watch.act(`the last ${years === 1 ? 'year' : years + ' years'}`, 'operation', () => page.keyboard.press('ArrowDown'), [...drawn, total(madeWithin(daysSince(years)))], true);
            await expect(page.getByTestId('analytics-total-value')).toHaveText(String(madeWithin(daysSince(years))), {timeout: 60_000});
        }
    }
    await close(page);
});
