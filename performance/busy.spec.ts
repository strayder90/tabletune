import {getFirestore, type DocumentData} from 'firebase-admin/firestore';
import {test} from '@playwright/test';

import {arriveAtWork, submitLogin} from '../e2e/restaurant';
import {seed, type Dataset} from './fixtures';
import {close, Stopwatch, venueChoice, type Sight} from './page';

const settled: Sight = {settled: true};
const LIST = '/operations/reservations?mode=restaurant';

/** One venue. In the busy one, each of 80 people changes something every 40 seconds. The extreme one shows where it ends. */
const evenings = [
    {label: 'busy', daily: 300, perSecond: 2},
    {label: 'extreme', daily: 1_000, perSecond: 8},
] as const;
const cases = evenings.flatMap((evening) => (['desktop', 'mobile'] as const).map((device) => ({...evening, device})));

for (const {label, daily, perSecond, device} of cases) {
    test(`a ${device} on ${label === 'busy' ? 'a busy' : 'an extreme'} evening`, async ({browser}) => {
        const isPhone = device === 'mobile';
        const r = await seed('L', {daily, guests: 2_000, history: 0, users: 80});
        const page = await (await browser.newContext(isPhone
            ? {viewport: {width: 390, height: 844}, deviceScaleFactor: 3, isMobile: true, hasTouch: true}
            : {viewport: {width: 1440, height: 900}})).newPage();
        const watch = await Stopwatch.on(page, `${device} on ${label === 'busy' ? 'a busy' : 'an extreme'} evening, ${daily} reservations and ${perSecond} changes a second: `, isPhone ? 4 : 1);
        const item = isPhone ? '[data-testid=reservation-card]' : 'tbody tr';
        const tab = (name: RegExp) => () => page.getByRole('button', {name}).click();

        await page.goto('/');
        await submitLogin(page, r.email, r.password);
        await venueChoice(page, isPhone).click();
        await arriveAtWork(page);
        // Left while it still reads, the dashboard goes on reading in the emulator, which slows down every later change.
        await watch.wait([settled, {css: '[aria-label^="Floor preview"]'}]);
        await page.goto(LIST);
        await watch.wait([settled, {css: item, text: 'Smith\\d'}]);
        const stop = changeSteadily(r, daily, perSecond);

        for (let i = 0; i < 20; i++) {
            await watch.act('status tab', 'tab', tab(/ CHECKED$/), [{css: item, text: 'Checked'}, {css: item, text: 'Pending', gone: true}]);
            await watch.act('status tab', 'tab', tab(/ Pending$/), [{css: item, text: 'Pending'}, {css: item, text: 'Checked', gone: true}]);
            if (i % 4 === 0) await watch.smoothness('scroll the list', () => watch.scroll(item, {yDistance: i % 8 ? 600 : -600}));
        }
        await stop();
        await close(page);
    });
}

/** Colleagues who change notes, which every open list hears about. */
function changeSteadily({organizationId}: Dataset, daily: number, perSecond: number): () => Promise<void> {
    const db = getFirestore();
    const writes: Promise<DocumentData>[] = [];
    const timer = setInterval(() => {
        writes.push(db.doc(`reservations/${organizationId}-r${writes.length % daily}`).update({notes: 'Change ' + writes.length}));
    }, 1_000 / perSecond);

    return async () => {
        const start = performance.now();

        clearInterval(timer);
        await Promise.all(writes);
        process.stdout.write(`  ${writes.length} changes, the emulator was ${Math.round(performance.now() - start)} ms behind at the end\n`);
    };
}
