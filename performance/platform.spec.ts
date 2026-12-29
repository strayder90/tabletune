import {readFileSync} from 'node:fs';

import {expect, test} from '@playwright/test';

import {openAdmin} from '../e2e/organization';
import {arriveAtWork, signIn} from '../e2e/restaurant';
import {measureAdministration} from './administration';
import {seed, seedCustomers, seedTeams} from './fixtures';
import {diagnose, type Sample} from './metrics';
import {close, Stopwatch, type Sight} from './page';

/** How many others there are. */
const ORGANIZATIONS = Number(process.env.PERF_ORGS);
const ALONE = 'one organization alone: ';
const rounds = 5;
const settled: Sight = {settled: true};
const LIST = '/operations/reservations?mode=restaurant';
const pages: [string, string, Sight[]][] = [
    ['dashboard', '/dashboard', [settled, {css: 'h4', text: '^300$'}, {css: '[aria-label^="Floor preview"]'}]],
    ['reservations', LIST, [settled, {css: 'tbody tr', text: 'Smith\\d'}]],
    ['schedule', '/operations/schedule', [settled, {css: '[aria-label$=" schedule"] button', text: 'Smith\\d'}]],
    ['events', '/operations/events', [settled, {css: '*', text: '^No event is running now$'}]],
    ['analytics', '/analytics', [settled, {css: 'h6', text: 'Team Performance'}, {css: '.MuiChartsSurface-root'}]],
    ['staff', '/admin/staff', [settled, {css: 'td, p, h6', text: 'Member'}]],
];

async function measure(watch: Stopwatch): Promise<void> {
    for (let round = 0; round <= rounds; round++) {
        watch.isWarmingUp = round === 0;
        for (const [name, url, sights] of pages) await watch.open(name, url, sights);
    }
}

const title = ORGANIZATIONS ? `one of ${ORGANIZATIONS} organizations: ` : ALONE;

test(ORGANIZATIONS ? `one organization among ${ORGANIZATIONS} others` : 'one organization alone', async ({browser}) => {
    const r = await seed('L');
    const admin = await openAdmin();
    const open = async (prefix: string) => {
        const page = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage();

        return [page, await Stopwatch.on(page, prefix)] as const;
    };

    if (ORGANIZATIONS) {
        await seedCustomers(admin, ORGANIZATIONS);
        process.stdout.write(`  ${ORGANIZATIONS} more organizations with ${await seedTeams(ORGANIZATIONS)} people\n`);
        const [page, watch] = await open(`administration, ${ORGANIZATIONS} complete organizations: `);

        await measureAdministration(page, watch, admin, ORGANIZATIONS);
        await close(page);
    }
    const [page, watch] = await open(title);

    await signIn(page, r);
    await arriveAtWork(page);
    await measure(watch);
    await close(page);
    if (!ORGANIZATIONS) return;

    // Milliseconds may grow, because the emulator searches everything. What a page reads must not.
    for (const [name] of pages) {
        const alone = documentsOf(ALONE + name);
        const among = documentsOf(title + name);

        if (alone && among) expect.soft(among, name).toBeLessThanOrEqual(alone * 1.05);
    }
});

/** How many documents a page read, the middle of all rounds. The visit alone had an emulator of its own and is a part of the same run. */
function documentsOf(name: string): number | undefined {
    const samples = readFileSync(`.performance/${process.env.PERF_RUN}/samples.jsonl`, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as Sample);

    return diagnose(samples)[name]?.docs;
}
