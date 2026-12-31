import {getFirestore} from 'firebase-admin/firestore';
import {expect, test, type Browser, type Page} from '@playwright/test';

import {VENUE} from '../e2e/organization';
import {arriveAtWork} from '../e2e/restaurant';
import {seed, sizes, type Dataset, type Size} from './fixtures';
import {close, Stopwatch, venueChoice, type Sight} from './page';

const size = process.env.PERF_SIZE as Size;
const isPhone = process.env.PERF_PROFILE === 'mobile';
const samples = Number(process.env.PERF_SAMPLES || 20);
const few = Math.max(3, Math.ceil(samples / 4));
const device = isPhone
    ? {viewport: {width: 390, height: 844}, deviceScaleFactor: 3, isMobile: true, hasTouch: true}
    : {viewport: {width: 1440, height: 900}};
/** A mid-range phone is about four times slower than this kind of computer. */
const slowdown = isPhone ? 4 : 1;
const prefix = `${isPhone ? 'mobile' : 'desktop'} ${size} `;

const LIST = '/operations/reservations?mode=restaurant';
const FLOOR = '/operations/reservations/floor';
const ITEM = isPhone ? '[data-testid=reservation-card]' : 'tbody tr';
const DIALOG = '[role=dialog]';
const settled: Sight = {settled: true};

if (!Object.hasOwn(sizes, size)) throw new Error('Unknown dataset ' + size);
if (!Number.isInteger(samples) || samples < 1) throw new Error('PERF_SAMPLES has to be a whole number');
test.describe.configure({mode: 'serial'});

let r: Dataset;
let page: Page;
let watch: Stopwatch;
let guest: Sight;
let booking: Sight;

const overview = (): Sight[] => [settled, {css: 'h4', text: `^${r.expected}$`}, {css: '[aria-label^="Floor preview"]'}];
const card = (label: string, count: number): Sight => ({css: 'button', text: `^${count}\\s*${label}`});
const countOf = async (label: string) => parseInt(await page.locator('button').filter({hasText: new RegExp(`^\\d+\\s*${label}`)}).first().innerText(), 10);
const repeat = async (times: number, action: (round: number) => Promise<void>) => {
    for (let i = 0; i < times; i++) await action(i);
};

/**
 * The list of the day is in order of time, so a new booking can be on any of its pages. In a large restaurant the
 * names of the guests come in later than their bookings, so one look at every page is not enough.
 */
async function turnToPageOf(name: string): Promise<void> {
    // The whole name, or Smith190 would do for Smith19.
    const found = page.locator(ITEM).filter({has: page.getByText(new RegExp(name + '$'))});
    const next = page.getByRole('button', {name: 'Go to next page'});

    await watch.wait([settled, {css: ITEM, text: 'Waiting'}, {css: ITEM, text: 'Pending', gone: true}]);
    await expect(async () => {
        if (await found.count() === 0 && await next.count() > 0) {
            await (await next.isEnabled() ? next : page.getByRole('button', {name: 'Go to page 1', exact: true})).click();
        }
        await expect(found).not.toHaveCount(0, {timeout: 300});
    }).toPass({intervals: [0], timeout: 60_000});
    await watch.wait([{css: ITEM, text: name}]);
}

async function openDevice(browser: Browser): Promise<[Page, Stopwatch]> {
    const opened = await (await browser.newContext(device)).newPage();

    return [opened, await Stopwatch.on(opened, prefix, slowdown)];
}

async function logIn(on: Page, stopwatch: Stopwatch): Promise<void> {
    await on.goto('/');
    await on.getByRole('textbox', {name: 'Email Address'}).fill(r.email);
    await on.getByRole('textbox', {name: 'Password'}).fill(r.password);
    await stopwatch.act('login', 'operation', () => on.getByRole('button', {name: 'Log In'}).click(), [settled, {css: 'td, h6', text: `^${VENUE}$`}]);
}

test.beforeAll(async ({browser}) => {
    r = await seed(size);
    guest = {css: ITEM, text: r.anyGuest};
    booking = {css: isPhone ? '[aria-label="Reservations of the day"] button' : '[aria-label$=" schedule"] button', text: r.anyGuest};
    [page, watch] = await openDevice(browser);
    watch.isWarmingUp = true;
    await logIn(page, watch);
    watch.isWarmingUp = false;
    await venueChoice(page, isPhone).click();
    await arriveAtWork(page);
    // Left while it still reads, the dashboard goes on reading in the emulator, and every later write waits for that.
    await watch.wait(overview());
});

test('login', async ({browser}) => {
    await repeat(few, async () => {
        const [on, stopwatch] = await openDevice(browser);

        await logIn(on, stopwatch);
        await close(on);
    });
});

test('page loads', async () => {
    const [downstairs] = r.levels;
    const routes: [string, string, Sight[]][] = [
        ['dashboard', '/dashboard', overview()],
        ['reservations', LIST, [settled, guest]],
        ['schedule', '/operations/schedule', [settled, booking]],
        ['floor map', FLOOR, [settled, {drawnTables: downstairs.length}]],
        ['analytics', '/analytics', [settled, {css: 'h6', text: 'Team Performance'}, {css: '.MuiChartsSurface-root'}]],
        ['events', '/operations/events', [settled, {css: '*', text: '^No event is running now$'}]],
        ['tables', '/operations/tables', [settled, {css: 'td, p, h6', text: 'Night 0'}]],
        ['staff', '/admin/staff', [settled, {css: 'td, p, h6', text: r.anyMember}]],
        ['settings', '/admin/settings/account', [settled, {css: 'p', text: 'Venue Owner'}]],
    ];

    // The editor is switched off on phones.
    if (!isPhone) routes.push(['floor editor', `/floor-maps/floors/${r.floorId}/edit`, [settled, {drawnTables: downstairs.length}]]);
    await repeat(samples + 1, async (round) => {
        watch.isWarmingUp = round === 0;
        for (const [name, url, sights] of routes) await watch.open(name, url, sights);
    });
});

test('cold starts', async () => {
    await repeat(few, () => watch.openCold('dashboard, empty browser cache', '/dashboard', overview()));
    await repeat(few, () => watch.openCold('dashboard, empty browser cache, slow 4G', '/dashboard', overview(), true));
});

test.describe('actions', () => {
    test.skip(isPhone && size === 'XL', 'The lists do not even open within the time limit, see the page loads');

    test('changing reservations', async () => {
        const db = getFirestore();
        const dialog = page.getByRole('dialog');

        await page.goto(LIST);
        await watch.wait([settled, guest]);
        await repeat(samples, async (round) => {
            const waiting = await countOf('Waiting');
            const name = 'Zoe Bench' + round;

            await watch.act('open booking form', 'modal', () => page.getByRole('button', {name: 'Add Reservation'}).first().click(), [{css: DIALOG, text: 'First Name'}]);
            await dialog.getByRole('textbox', {name: 'First Name'}).fill('Zoe');
            await dialog.getByRole('textbox', {name: 'Last Name'}).fill('Bench' + round);
            await watch.act('create reservation', 'operation', () => dialog.getByRole('button', {name: 'Create'}).click(), [{css: DIALOG, gone: true}, card('Waiting', waiting + 1)]);

            await page.getByRole('button', {name: / Waiting$/}).click();
            await turnToPageOf(name);
            await page.getByRole('button', {name: 'Actions for ' + name}).click();
            await page.getByRole('menuitem', {name: 'Edit'}).click();
            await dialog.getByRole('spinbutton', {name: 'Guests'}).fill('4');
            // A dialog that still fades in does not count as open, so it would look closed already.
            await watch.wait([{css: DIALOG}]);
            await watch.act('update reservation', 'operation', () => dialog.getByRole('button', {name: 'Save'}).click(), [{css: DIALOG, gone: true}, {css: ITEM, text: 'Waiting'}]);
            // Closing the form keeps the page of the list. This waits until the saved booking is on it.
            await turnToPageOf(name);

            await page.getByRole('button', {name: 'Actions for ' + name}).click();
            await page.getByRole('menuitem', {name: 'Delete'}).click();
            await watch.wait([{css: DIALOG}]);
            await watch.act('delete reservation', 'operation', () => dialog.getByRole('button', {name: 'Delete'}).click(), [{css: DIALOG, gone: true}, card('Waiting', waiting)]);

            await page.getByRole('button', {name: / Pending$/}).click();
            await watch.wait([{css: ITEM, text: 'Pending'}, {css: ITEM, text: 'Waiting', gone: true}]);
            const present = await countOf('CHECKED');

            await page.locator(ITEM).first().click();
            await dialog.getByRole('button', {name: 'Check', exact: true}).click();
            const confirm = page.getByRole('dialog').last().getByRole('button', {name: /^Check/}).last();

            await confirm.waitFor();
            const isConfirmation = await dialog.getByText('Reservation Details').count() === 0 || await page.getByRole('dialog').count() > 1;

            if (!isConfirmation) throw new Error('Checking in no longer asks for confirmation');
            await watch.act('check in', 'operation', () => confirm.click(), [card('CHECKED', present + 1)]);
            // The next round needs somebody to check in as well.
            const [last] = (await db.collection('reservations').where('organizationId', '==', r.organizationId).where('status', '==', 'checked_in')
                .orderBy('updatedAt', 'desc').limit(1).get()).docs;

            await last!.ref.update({status: 'confirmed'});
            await page.goto(LIST);
            await watch.wait([settled, guest, card('CHECKED', present)]);
        });
    });

    test('looking up reservations', async () => {
        const search = page.getByRole('textbox', {name: 'Search reservations...'});
        const sought = r.guest(29);
        const others = `^(?![^]*${sought})`;

        await page.goto(LIST);
        await watch.wait([settled, guest]);
        await repeat(samples, async () => {
            await watch.act('status tab', 'tab', () => page.getByRole('button', {name: / CHECKED$/}).click(), [{css: ITEM, text: 'Checked'}, {css: ITEM, text: 'Pending', gone: true}]);
            await watch.act('status tab', 'tab', () => page.getByRole('button', {name: / Pending$/}).click(), [{css: ITEM, text: 'Pending'}, {css: ITEM, text: 'Checked', gone: true}]);
            // On a phone the search is in a sheet, and the list behind it follows at once.
            if (isPhone) await page.getByRole('button', {name: 'Filters'}).first().click();
            await search.focus();
            await watch.act('search a guest', 'search', () => page.keyboard.insertText(sought), [{css: ITEM, text: sought}, {css: ITEM, text: others, gone: true}]);
            await search.fill('');
            if (isPhone) await page.keyboard.press('Escape');
            await watch.wait([{css: ITEM, text: others}, {css: '[data-testid=reservations-filters-sheet]', gone: true}]);
            await watch.act('open details', 'modal', () => page.locator(ITEM).first().click(), [{css: DIALOG, text: `Reservation Details[^]*${r.anyGuest}`}]);
            await watch.act('close details', 'modal', () => page.getByRole('button', {name: 'Dismiss details'}).click(), [{css: DIALOG, gone: true}]);
            await watch.act('open row menu', 'dropdown', () => page.getByRole('button', {name: /^Actions for/}).first().click(), [{css: '[role=menu]'}]);
            await page.keyboard.press('Escape');
            await watch.wait([{css: '[role=menu]', gone: true}]);
        });
        await repeat(few, async () => {
            await page.goto(LIST);
            await watch.wait([settled, guest]);
            await watch.smoothness('scroll the list', () => watch.scroll(ITEM, {yDistance: -900}));
        });
    });

    test('working on the floor', async () => {
        const db = getFirestore();
        const dialog = page.getByRole('dialog');
        const [downstairs, upstairs] = r.levels;
        const press = async (tableId: string) => {
            const {x, y} = await page.evaluate((id) => window.perf.middleOf(id), tableId);

            await (isPhone ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
        };
        const waiting = db.doc('reservations/' + r.waitingId);

        // Nobody reloads the app every few seconds. Without a pause this browser gets slower with every round, and the numbers would be about that.
        const pause = () => page.waitForTimeout(3_000);

        await repeat(samples, async () => {
            await pause();
            await page.goto(FLOOR);
            await watch.wait([settled, {drawnTable: downstairs[0]}]);
            await page.getByRole('button', {name: 'Filters', exact: true}).click();
            await watch.act('switch floor level', 'operation', () => page.getByRole('button', {name: 'Floor 2'}).click(), [{drawnTable: upstairs[0]}]);
            await page.getByRole('button', {name: 'Floor 1'}).click();
            await watch.wait([{drawnTable: downstairs[0]}]);
            await page.keyboard.press('Escape');
            await expect(dialog).toHaveCount(0);
            // On a computer the filters fade out over the floor and take a click that comes too early.
            await expect(page.locator('.MuiPopover-root')).toHaveCount(0);
            await watch.act('open a table', 'modal', () => press(downstairs[0]!), [{css: DIALOG, text: `Table T1[^]*${r.anyGuest}`}]);

            await pause();
            await page.goto(LIST);
            await watch.wait([settled, guest]);
            await page.getByRole('button', {name: / Waiting$/}).click();
            await turnToPageOf(r.guest(19));
            await page.locator(ITEM).filter({has: page.getByText(new RegExp(r.guest(19) + '$'))}).first().click();
            await dialog.getByRole('button', {name: 'Assign table'}).click();
            await watch.wait([settled, {drawnTable: r.freeTable}, {css: DIALOG, gone: true}]);
            await press(r.freeTable);
            await watch.act('assign table', 'operation', () => dialog.getByRole('button', {name: 'Assign', exact: true}).click(), [{css: '*', text: '^Table assigned\\.$'}]);
            await waiting.update({tableId: null, status: 'waiting'});
        });
    });

    test('movement', async () => {
        await repeat(few, async () => {
            await page.goto('/operations/schedule');
            await watch.wait([settled, booking]);
            await watch.smoothness('scroll the schedule', () => watch.scroll(isPhone ? '[aria-label="Reservations of the day"]' : '[aria-label="Reservation schedule grid"]',
                {yDistance: -900}));
            if (!isPhone) await watch.smoothness('scroll the schedule sideways', () => watch.scroll('[aria-label="Reservation schedule grid"]', {xDistance: -900}));
        });
        if (isPhone) return;
        await repeat(few, async () => {
            await page.goto(`/floor-maps/floors/${r.floorId}/edit`);
            await watch.wait([settled, {drawnTables: r.levels[0].length}]);
            const {x, y} = await page.evaluate((id) => window.perf.middleOf(id), r.levels[0][0]!);

            await page.mouse.move(x, y);
            await page.mouse.down();
            await watch.smoothness('drag a table in the editor', async () => {
                for (let step = 1; step <= 60; step++) {
                    await page.mouse.move(x + step * 3, y + step * 2);
                    await page.evaluate(() => new Promise(requestAnimationFrame));
                }
            });
            await page.mouse.up();
            await watch.smoothness('zoom the editor', async () => {
                for (let step = 0; step < 40; step++) {
                    await page.mouse.wheel(0, step < 20 ? -40 : 40);
                    await page.evaluate(() => new Promise(requestAnimationFrame));
                }
            });
        });
    });

    // Last, because it leaves pages that still read. The emulator goes on with those reads, and saving would wait for them.
    test('moving between pages', async () => {
        const openSchedule = () => page.getByRole('link', {name: 'Open schedule'}).click();

        await repeat(samples, async () => {
            await page.goto('/dashboard');
            await watch.wait(overview());
            await watch.act('dashboard to schedule, first visit', 'operation', openSchedule, [settled, {path: '/schedule'}, booking]);
            await watch.act('back to dashboard', 'cached', () => page.getByRole('button', {name: 'Go back'}).click(), [{path: '/dashboard'}, ...overview()]);
            await watch.act('dashboard to schedule, second visit', 'cached', openSchedule, [settled, {path: '/schedule'}, booking]);
            if (isPhone) return;
            await watch.act('schedule, next day', 'operation', () => page.getByRole('button', {name: 'Next period'}).click(), [settled, {...booking, gone: true}]);
        });
        if (sizes[size].venues > 1) {
            await repeat(samples, async () => {
                await page.goto('/venues');
                await watch.wait([settled, {css: 'td, h6', text: 'Annex 1'}]);
                await venueChoice(page, isPhone, 'Annex 1').click();
                await watch.wait([settled, {path: '/dashboard'}]);
                await page.goto('/venues');
                await watch.wait([settled, {css: 'td, h6', text: `^${VENUE}$`}]);
                await watch.act('switch venue', 'operation', () => venueChoice(page, isPhone).click(), [{path: '/dashboard'}, ...overview()]);
            });
        }
    });
});
