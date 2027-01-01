/**
 * A table shows a saved change at once, without waiting for the database to report it. In most tests that report is held back
 * on purpose: a table that is only right because the report came quickly would otherwise pass, and look free to a hostess
 * whenever the line is slow.
 */
import type {Locator, Page} from '@playwright/test';

import {expect, fillInGuest, signIn, signInMember, test, type Restaurant} from './restaurant';
import {drawnLines, drawnStatus, goWithin, holdReportsAfterSave, prepareReports, recordedStatuses, recordTable, releaseReports, tapTable} from './table-status';

const FLOOR = '/operations/reservations/floor';
const LIST = '/operations/reservations?mode=restaurant';
const SCHEDULE = '/operations/schedule';
/** How the browser asks the database to save something. */
const SAVE = /:commit(\?|$)/;
const CREATED = 'Reservation created.';
const ASSIGNED = 'Table assigned.';

const devices = [
    {name: 'on a computer', use: {}},
    {name: 'on a phone', use: {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true}},
];

const dialog = (page: Page, name: string) => page.getByRole('dialog', {name});
const card = (page: Page, guest: string): Locator => page.getByRole('row', {name: new RegExp(guest)}).or(page.getByText(guest, {exact: true})).first();

const startWork = async (page: Page, restaurant: Restaurant) => signInMember(page, await restaurant.addMember({kind: 'manager'}));

async function assignFromList(page: Page, guest: string, waiting: number): Promise<void> {
    await page.getByRole('button', {name: `${waiting} Waiting`}).click();
    await card(page, guest).click();
    await dialog(page, 'Reservation Details').getByRole('button', {name: 'Assign table'}).click();
}

async function assignOnFloor(page: Page, tableId: string): Promise<void> {
    await tapTable(page, tableId);
    await dialog(page, 'Assign Table').getByRole('button', {name: 'Assign'}).click();
}

/** For a page that only closes the form: from the save on, the table goes from one status to the other and nowhere else. */
async function expectOnlyChange(page: Page, from: string, to: string): Promise<void> {
    await expect.poll(async () => (await recordedStatuses(page)).all.at(-1)).toBe(to);
    expect((await recordedStatuses(page)).all).toEqual([from, to]);
}

/** The table is right in the very frame in which the page says that the booking is saved, and in every later one. */
async function expectAtOnce(page: Page, announcement: string, status: string, history: string[]): Promise<void> {
    await expect(page.getByText(announcement)).toBeVisible();
    await expect.poll(async () => (await recordedStatuses(page)).announced).not.toEqual([]);
    expect(await recordedStatuses(page)).toEqual({all: history, announced: [status]});
}

for (const {name, use} of devices) {
    test.describe(name, () => {
        test.use(use);

        test.beforeEach(({page}) => prepareReports(page));

        test('a new booking takes its table before the database has reported it, and keeps it afterwards', async ({page, restaurant}) => {
            await startWork(page, restaurant);
            await page.goto(FLOOR);
            await tapTable(page, restaurant.tableId);
            await fillInGuest(dialog(page, 'New Reservation'), 'Ada');
            await holdReportsAfterSave(page);
            await recordTable(page, restaurant.tableId, CREATED);
            await dialog(page, 'New Reservation').getByRole('button', {name: 'Create'}).click();
            await expectAtOnce(page, CREATED, 'reserved', ['free', 'reserved']);

            // The table knows its guest, and is not offered a second time.
            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'Table T1')).toContainText('Ada Guest');
            await page.keyboard.press('Escape');

            await releaseReports(page);
            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'Table T1').getByRole('heading', {level: 3})).toHaveText(['Ada Guest']);
            expect((await recordedStatuses(page)).all).toEqual(['free', 'reserved']);
            await page.reload();
            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'Table T1').getByRole('heading', {level: 3})).toHaveText(['Ada Guest']);
            expect(await restaurant.stored('reservations')).toHaveLength(1);
        });

        test('guests from the list who are given a table have it at once, also on the floor that was open before', async ({page, restaurant}) => {
            await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null});
            await startWork(page, restaurant);
            // The floor of today is known from before, with a table that is still free.
            await page.goto(FLOOR);
            await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('free');
            await page.getByRole('button', {name: 'Back', exact: true}).click();
            await page.waitForURL('**/dashboard');
            await goWithin(page, LIST);
            await assignFromList(page, 'Wanda Waiting', 1);
            await holdReportsAfterSave(page);
            await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('free');
            await recordTable(page, restaurant.tableId, ASSIGNED);
            await assignOnFloor(page, restaurant.tableId);
            await expectAtOnce(page, ASSIGNED, 'reserved', ['free', 'reserved']);

            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'Table T1')).toContainText('Wanda Waiting');
            await releaseReports(page);
            await expect(dialog(page, 'Table T1').getByRole('heading', {level: 3})).toHaveText(['Wanda Waiting']);
            expect((await recordedStatuses(page)).all).toEqual(['free', 'reserved']);
        });

        test('several guests are given tables one right after the other, and all of them keep theirs from page to page', async ({page, restaurant}) => {
            const second = await restaurant.addTable('T2', {wasBooked: true});

            await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null});
            await restaurant.book('Walter Waiting', {status: 'waiting', tableId: null});
            await startWork(page, restaurant);
            await page.goto(FLOOR);
            await expect.poll(() => drawnStatus(page, second)).toBe('free');
            await goWithin(page, LIST);
            await assignFromList(page, 'Wanda Waiting', 2);
            await holdReportsAfterSave(page);
            await assignOnFloor(page, restaurant.tableId);
            await expect(page.getByText(ASSIGNED)).toBeVisible();
            expect(await drawnStatus(page, restaurant.tableId)).toBe('reserved');

            // The list knows that only one of them still waits.
            await goWithin(page, LIST);
            await assignFromList(page, 'Walter Waiting', 1);
            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'Table T1')).toContainText('Wanda Waiting');
            await page.keyboard.press('Escape');
            await expect(dialog(page, 'Table T1')).toBeHidden();
            await assignOnFloor(page, second);
            await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
            expect(await drawnStatus(page, restaurant.tableId)).toBe('reserved');

            await goWithin(page, '/dashboard');
            await expect.poll(() => drawnStatus(page, second)).toBe('gone');
            await goWithin(page, FLOOR);
            await recordTable(page, restaurant.tableId, ASSIGNED);
            await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
            await releaseReports(page);
            await page.waitForFunction(() => (window as unknown as {frames: unknown[]}).frames.length > 30);
            expect((await recordedStatuses(page)).all.filter((status) => status !== 'gone')).toEqual(['reserved']);
            expect(await drawnStatus(page, second)).toBe('reserved');
            expect((await restaurant.stored('reservations')).map(({tableId}) => tableId).sort()).toEqual([restaurant.tableId, second].sort());
        });

        test('guests of the scheduler who are given a table have it at once, on the floor and in the scheduler', async ({page, restaurant}) => {
            await restaurant.book('Sam Scheduled', {status: 'waiting', tableId: null});
            await startWork(page, restaurant);
            await page.goto(SCHEDULE);

            if (name === 'on a phone') {
                await page.getByRole('button', {name: /^Needs a table/}).click();
                await page.getByRole('list', {name: 'Reservations without a table'}).getByRole('button', {name: /Sam Scheduled/}).click();
            } else {
                await page.getByRole('button', {name: 'Assign reservations'}).click();
                await dialog(page, 'Assign reservations').getByRole('button', {name: /^Sam Scheduled - /}).click();
            }
            await dialog(page, 'Reservation Details').getByRole('button', {name: 'Assign table'}).click();
            await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('free');
            await holdReportsAfterSave(page);
            await recordTable(page, restaurant.tableId, ASSIGNED);
            await assignOnFloor(page, restaurant.tableId);
            await expectAtOnce(page, ASSIGNED, 'reserved', ['free', 'reserved']);
            await page.getByRole('button', {name: 'Back', exact: true}).click();
            await expect(page.getByRole('button', {name: /Sam Scheduled/})).toBeVisible();
            await expect(page.getByRole('button', {name: /^(Needs a table|Assign reservations)/})).toHaveCount(0);
            await releaseReports(page);
        });

        test('guests who are late are picked for a table in its own form, and have it from now on', async ({page, restaurant}) => {
            await restaurant.book('Lara Late', {status: 'pending', tableId: null, startsIn: -0.75, lasts: 2});
            const [before] = await restaurant.stored('reservations');

            await startWork(page, restaurant);
            await page.goto(FLOOR);
            await tapTable(page, restaurant.tableId);
            const form = dialog(page, 'New Reservation');

            await form.getByRole('switch', {name: /Add scheduled reservation/}).click();

            if (name === 'on a phone') await form.getByRole('button', {name: 'Choose guest'}).click();
            else await form.getByRole('combobox', {name: /Guest name/}).click();
            await page.getByRole('option', {name: /Lara Late/}).click();
            await holdReportsAfterSave(page);
            await recordTable(page, restaurant.tableId, 'Reservation updated.');
            await form.getByRole('button', {name: /^(Assign|Create|Save)$/}).click();
            await expect(form).toBeHidden();
            await expectOnlyChange(page, 'free', 'reserved');
            const stored = await restaurant.stored('reservations');

            expect(stored).toHaveLength(1);
            expect(stored[0]).toMatchObject({tableId: restaurant.tableId});
            // Their time starts when they sit down, or the table would be offered again after what is left of the hour.
            expect(stored[0]!['startsAt'].toMillis()).toBeGreaterThan(before!['startsAt'].toMillis());
            await releaseReports(page);
            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'Table T1').getByRole('heading', {level: 3})).toHaveText(['Lara Late']);
        });

        test('guests check in and leave, and the table follows each step at once', async ({page, restaurant}) => {
            await restaurant.book('Ada Guest');
            await startWork(page, restaurant);
            await page.goto(FLOOR);
            await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('reserved');
            await holdReportsAfterSave(page);
            await recordTable(page, restaurant.tableId, 'Reservation checked in.');
            await tapTable(page, restaurant.tableId);
            await dialog(page, 'Table T1').getByRole('button', {name: 'Check'}).click();
            await expectAtOnce(page, 'Reservation checked in.', 'occupied', ['reserved', 'occupied']);

            await expect(dialog(page, 'Table T1')).toBeHidden();
            await recordTable(page, restaurant.tableId, 'The table is free.');
            await tapTable(page, restaurant.tableId);
            await dialog(page, 'Table T1').getByRole('button', {name: 'Free'}).click();
            await expectAtOnce(page, 'The table is free.', 'free', ['occupied', 'free']);
            await releaseReports(page);
            await tapTable(page, restaurant.tableId);
            await expect(dialog(page, 'New Reservation')).toBeVisible();
            expect((await recordedStatuses(page)).all).toEqual(['occupied', 'free']);
        });

        test('a booking that is given up or deleted leaves its table at once', async ({page, restaurant}) => {
            const second = await restaurant.addTable('T2');

            await restaurant.book('Ada Guest');
            await restaurant.book('Bob Guest', {tableId: second});
            await signInMember(page, await restaurant.addMember({custom: {permissions: {reservations: 15, events: 1, tables: 1}}}));
            await page.goto(FLOOR);
            await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
            await recordTable(page, restaurant.tableId, 'Reservation updated.');
            await tapTable(page, restaurant.tableId);
            await dialog(page, 'Table T1').getByRole('button', {name: 'Edit'}).click();
            await dialog(page, 'Edit Reservation').getByRole('combobox', {name: 'Status'}).click();
            await page.getByRole('option', {name: 'Free'}).click();
            await holdReportsAfterSave(page);
            await dialog(page, 'Edit Reservation').getByRole('button', {name: 'Save'}).click();
            await expectAtOnce(page, 'Reservation updated.', 'free', ['reserved', 'free']);

            await expect(dialog(page, 'Edit Reservation')).toBeHidden();
            await releaseReports(page);
            await recordTable(page, second, 'Reservation updated.');
            await tapTable(page, second);
            await dialog(page, 'Table T2').getByRole('button', {name: 'Edit'}).click();
            await dialog(page, 'Edit Reservation').getByRole('button', {name: 'Delete'}).click();
            await holdReportsAfterSave(page);
            await dialog(page, 'Delete Reservation?').getByRole('button', {name: 'Delete'}).click();
            await expectOnlyChange(page, 'reserved', 'free');
            await releaseReports(page);
            expect(await restaurant.stored('reservations')).toHaveLength(1);
            expect(await drawnStatus(page, restaurant.tableId)).toBe('free');
        });

        test('an event table is taken at once by a new booking, and by guests of its wait list', async ({page, restaurant}) => {
            const second = await restaurant.addTable('T2');
            const eventId = await restaurant.addEvent({name: 'Jazz night', startsIn: 24});
            const floor = `/operations/events/${eventId}/floors/${restaurant.floorId}`;
            const waiting = await restaurant.book('Eve Night', {eventId, startsIn: 24, status: 'waiting', tableId: null});

            await startWork(page, restaurant);
            await page.goto(floor);
            await tapTable(page, restaurant.tableId);
            await fillInGuest(dialog(page, 'New Reservation'), 'Ada');
            await holdReportsAfterSave(page);
            await recordTable(page, restaurant.tableId, CREATED);
            await dialog(page, 'New Reservation').getByRole('button', {name: 'Create'}).click();
            await expect(dialog(page, 'New Reservation')).toBeHidden();
            await expectOnlyChange(page, 'free', 'reserved');
            await releaseReports(page);

            await goWithin(page, `/operations/reservations/assign/${waiting}`);
            await expect.poll(() => drawnStatus(page, second)).toBe('free');
            expect(await drawnStatus(page, restaurant.tableId)).toBe('reserved');
            await holdReportsAfterSave(page);
            await assignOnFloor(page, second);
            await page.waitForURL('**/operations/reservations');
            await goWithin(page, floor);
            await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
            await recordTable(page, second, CREATED);
            await releaseReports(page);
            await tapTable(page, second);
            await expect(page.getByRole('dialog')).toContainText('Eve Night');
            expect((await recordedStatuses(page)).all).toEqual(['reserved']);
            await page.reload();
            await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
        });

        test('a refused assignment leaves the table free, and the next try takes it at once', async ({page, restaurant}) => {
            await restaurant.book('Wanda Waiting', {status: 'waiting', tableId: null});
            await startWork(page, restaurant);
            await page.goto(LIST);
            await assignFromList(page, 'Wanda Waiting', 1);
            await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('free');
            await recordTable(page, restaurant.tableId, ASSIGNED);
            await page.route(SAVE, (route) => route.fulfill({status: 403, json: {error: {code: 403, status: 'PERMISSION_DENIED', message: 'Refused by the test'}}}));
            await assignOnFloor(page, restaurant.tableId);
            await expect(page.getByRole('alert').filter({hasNotText: 'Please assign'}).first()).toBeVisible();
            expect((await recordedStatuses(page)).all).toEqual(['free']);

            await page.unroute(SAVE);
            await expect(dialog(page, 'Assign Table')).toBeHidden();
            await holdReportsAfterSave(page);
            await assignOnFloor(page, restaurant.tableId);
            await expectAtOnce(page, ASSIGNED, 'reserved', ['free', 'reserved']);
            await releaseReports(page);
            expect(await restaurant.stored('reservations')).toHaveLength(1);
        });

        test('two people work on one floor: the quicker one gets the table, and what a colleague does later counts', async ({page, secondDevice: other, restaurant}) => {
            const second = await restaurant.addTable('T2');

            await prepareReports(other);
            await startWork(page, restaurant);
            await signInMember(other, await restaurant.addMember({kind: 'hostess'}));
            await page.goto(FLOOR);
            await other.goto(FLOOR);
            await tapTable(page, restaurant.tableId);
            await fillInGuest(dialog(page, 'New Reservation'), 'Ada');
            await holdReportsAfterSave(page);
            await dialog(page, 'New Reservation').getByRole('button', {name: 'Create'}).click();
            await expect(page.getByText(CREATED)).toBeVisible();
            await expect.poll(() => drawnStatus(other, restaurant.tableId)).toBe('reserved');

            // The colleague seats Ada and gives the second table away. The first device has not heard of either.
            await tapTable(other, restaurant.tableId);
            await dialog(other, 'Table T1').getByRole('button', {name: 'Check'}).click();
            await expect(other.getByText('Reservation checked in.')).toBeVisible();
            await expect(dialog(other, 'Table T1')).toBeHidden();
            await tapTable(page, second);
            await fillInGuest(dialog(page, 'New Reservation'), 'Slow');
            await tapTable(other, second);
            await fillInGuest(dialog(other, 'New Reservation'), 'Quick');
            await dialog(other, 'New Reservation').getByRole('button', {name: 'Create'}).click();
            await expect(other.getByText(CREATED)).toBeVisible();
            await dialog(page, 'New Reservation').getByRole('button', {name: 'Create'}).click();
            await expect(dialog(page, 'New Reservation').getByRole('alert')).toContainText(/already/);
            await expect(dialog(page, 'New Reservation').getByRole('textbox', {name: 'First Name'})).toHaveValue('Slow');

            await releaseReports(page);
            await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('occupied');
            await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
            expect(await drawnStatus(other, second)).toBe('reserved');
            expect(await restaurant.stored('reservations')).toHaveLength(2);
        });
    });
}

test('guests who are moved in the scheduler leave one table and take the other in the same moment', async ({page, restaurant}) => {
    const second = await restaurant.addTable('T2');
    const column = (table: string) => page.getByRole('group', {name: `${table} schedule`});
    const ada = (table: string) => column(table).getByRole('button', {name: /^Ada Guest/});

    await prepareReports(page);
    await restaurant.book('Ada Guest', {startsIn: 1});
    await startWork(page, restaurant);
    await page.goto(FLOOR);
    await expect.poll(() => drawnStatus(page, second)).toBe('free');
    await goWithin(page, SCHEDULE);
    await expect(ada('T1')).toBeVisible();
    await holdReportsAfterSave(page);
    await ada('T1').dragTo(column('T2'), {sourcePosition: {x: 30, y: 8}, targetPosition: {x: 30, y: (await ada('T1').boundingBox())!.y - (await column('T2').boundingBox())!.y + 8}});
    await expect(page.getByText('Reservation updated.')).toBeVisible();
    await expect(ada('T2')).toBeVisible();
    await expect(ada('T1')).toHaveCount(0);
    await goWithin(page, FLOOR);
    await expect.poll(() => drawnStatus(page, second)).toBe('reserved');
    expect(await drawnStatus(page, restaurant.tableId)).toBe('free');
    await releaseReports(page);
    await tapTable(page, second);
    await expect(dialog(page, 'Table T2').getByRole('heading', {level: 3})).toHaveText(['Ada Guest']);
});

test('the floor editor shows a table as it was designed, whoever sits there', async ({page, restaurant}) => {
    const editor = `/floor-maps/floors/${restaurant.floorId}/edit`;

    await prepareReports(page);
    await signIn(page, restaurant);
    await page.goto(editor);
    await expect.poll(async () => (await drawnLines(page, restaurant.tableId)).length).toBeGreaterThan(0);
    const designed = await drawnLines(page, restaurant.tableId);

    await restaurant.book('Ada Guest', {status: 'checked_in'});
    await goWithin(page, FLOOR);
    await expect.poll(() => drawnStatus(page, restaurant.tableId)).toBe('occupied');
    await goWithin(page, editor);
    await expect(page.getByText('1 table', {exact: true})).toBeVisible();
    await expect.poll(() => drawnLines(page, restaurant.tableId)).toEqual(designed);
});
