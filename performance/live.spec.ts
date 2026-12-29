import {getFirestore} from 'firebase-admin/firestore';
import {test} from '@playwright/test';

import {arriveAtWork, signIn, submitLogin} from '../e2e/restaurant';
import {seed} from './fixtures';
import {Stopwatch, type Sight} from './page';

const samples = Number(process.env.PERF_SAMPLES || 20);

test('a colleague sees who has arrived', async ({page, browser}) => {
    const r = await seed('M');
    const colleague = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage();
    const watch = await Stopwatch.on(page, 'two browsers M ');
    const theirs = await Stopwatch.on(colleague, '');
    const hostess = await r.addMember({kind: 'hostess'});
    const list = '/operations/reservations?mode=restaurant';
    const booking = getFirestore().doc(`reservations/${r.organizationId}-r100`);
    const checkedIn = 'button';
    const count = (number: number): Sight => ({css: checkedIn, text: `^${number}\\s*CHECKED`});

    await signIn(page, r);
    await colleague.goto('/');
    await submitLogin(colleague, hostess.email, hostess.password);
    await arriveAtWork(colleague);
    await colleague.goto(list);
    const before = parseInt(await colleague.getByRole('button', {name: / CHECKED$/}).innerText(), 10);

    for (let i = 0; i < samples; i++) {
        await page.goto(`/operations/reservations/${booking.id}/details?mode=restaurant`);
        await Promise.all([watch.wait([{settled: true}, count(before)]), theirs.wait([{settled: true}, count(before)])]);
        await page.getByRole('dialog').getByRole('button', {name: 'Check', exact: true}).click();
        await page.getByRole('dialog').last().getByRole('button', {name: /^Check/}).last().waitFor();
        await watch.share('check in reaches a colleague', () => page.getByRole('dialog').last().getByRole('button', {name: /^Check/}).last().click(),
            [count(before + 1)], colleague, [count(before + 1)]);
        await booking.update({status: 'confirmed'});
    }
});
