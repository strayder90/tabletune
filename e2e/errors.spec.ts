/** What people read, can do and can pass on when something goes wrong. What the pages show meanwhile is in availability.spec.ts. */
import type {Locator, Page} from '@playwright/test';

import {chooseVenue, clickTheTable, expect, fillInGuest, floorPlan, openMenu, openTheTable, signIn, signInMember, submitLogin, test} from './restaurant';

const DATABASE = /localhost:8080\//;
const COMMIT = /:commit(\?|$)/;
/** Firestore only notices after a while that it is offline, and the app tries a second time. */
const NOTICED = {timeout: 45_000};
const REFUSED = 'You don’t have access';

const newBooking = (page: Page) => page.getByRole('dialog', {name: 'New Reservation'});
const copied = (page: Page) => page.evaluate(() => (window as unknown as {copied: string[]}).copied);

/** Sends every question about these documents to a collection that does not exist (`__broken__`) or that nobody may read. */
async function failFor(page: Page, collections: string, other: '__broken__' | 'forbidden'): Promise<void> {
    await page.route(DATABASE, async (route) => {
        const body = route.request().postData();

        await route.continue(body ? {
            postData: body.replace(new RegExp(`%22collectionId%22%3A%22(${collections})%22`, 'g'), `%22collectionId%22%3A%22${other}%22`)
                .replace(new RegExp(`%2Fdocuments%2F(${collections})%2F`, 'g'), `%2Fdocuments%2F${other}%2F`),
        } : {});
    });
}

/** Writes down what the app copies, or refuses it as a browser can. */
async function watchClipboard(page: Page, isAllowed = true): Promise<void> {
    await page.addInitScript((allowed) => {
        const list: string[] = [];

        Object.assign(window, {copied: list});
        Object.defineProperty(navigator, 'clipboard', {value: {
            writeText: (text: string) => allowed ? Promise.resolve(void list.push(text)) : Promise.reject(new DOMException('no', 'NotAllowedError')),
        }});
    }, isAllowed);
}

async function startBooking(page: Page, guest: string): Promise<Locator> {
    await page.goto('/operations/reservations/floor');
    await openTheTable(page);
    await fillInGuest(newBooking(page), guest);

    return newBooking(page);
}

/** A page that cannot load its list. */
async function breakTheEvents(page: Page): Promise<void> {
    await failFor(page, 'events', '__broken__');
    await page.goto('/operations/events');
    await expect(page.getByText('Unable to load the events')).toBeVisible(NOTICED);
}

test.describe('logging in', () => {
    test('a wrong password and an unknown address get the same answer, and the right password works after them', async ({page, restaurant}) => {
        const answer = page.getByRole('alert');

        await page.goto('/');
        await submitLogin(page, restaurant.email, 'not the password');
        await expect(answer).toContainText('Invalid email or password.');
        const first = await answer.innerText();

        await submitLogin(page, 'nobody@tabletune.test', 'not the password');
        await expect(page.getByRole('button', {name: 'Log In'})).toBeEnabled();
        expect(await answer.innerText()).toBe(first);

        await submitLogin(page, restaurant.email, restaurant.password);
        await chooseVenue(page);
        await expect(answer.filter({hasText: 'Invalid email or password.'})).toHaveCount(0);
    });

    test('without a connection the login says so, and not that the password is wrong', async ({page, restaurant}) => {
        await page.goto('/');
        await page.route(/accounts:signInWithPassword/, (route) => route.abort());
        await submitLogin(page, restaurant.email, restaurant.password);
        await expect(page.getByRole('alert')).toContainText('can’t reach the server');
        await expect(page.getByRole('alert')).not.toContainText(/password/i);

        await page.unroute(/accounts:signInWithPassword/);
        await page.getByRole('button', {name: 'Log In'}).click();
        await chooseVenue(page);
    });
});

test.describe('saving a booking', () => {
    test('a table that was taken meanwhile keeps the guest in the form, and another time can be chosen there', async ({page, restaurant}) => {
        await signIn(page, restaurant);
        await page.goto(`/operations/reservations/floor/${restaurant.floorId}/tables/${restaurant.tableId}/add`);
        const form = newBooking(page);

        await fillInGuest(form, 'Eve');
        await restaurant.book('Ada Guest');
        await form.getByRole('button', {name: 'Create'}).click();
        const problem = form.getByRole('alert').filter({hasText: 'Table already reserved'});

        await expect(problem).toBeVisible();
        await expect(form.getByRole('textbox', {name: 'First Name'})).toHaveValue('Eve');

        for (const [part, hour] of [['Starts', '18'], ['Ends', '20']] as const) {
            await form.getByRole('group', {name: part}).getByRole('spinbutton', {name: 'Hours'}).click();
            await page.keyboard.type(hour);
        }
        await form.getByRole('button', {name: 'Create'}).click();
        await expect(page.getByText('Reservation created.')).toBeVisible();
        const bookings = await restaurant.stored('reservations');

        expect(bookings.map(({guestName}) => guestName.firstName).sort()).toEqual(['Ada', 'Eve']);
    });

    test('guests whose table was taken meanwhile get another one from the same page', async ({page, secondDevice: colleague, restaurant}) => {
        const beside = await restaurant.addTable('T2', {positionX: 620, positionY: 290});

        await restaurant.book('Ada Guest', {status: 'waiting', tableId: null});
        await signIn(page, restaurant);
        await page.goto('/operations/reservations?mode=restaurant');
        await page.getByRole('button', {name: '1 Waiting'}).click();
        await page.getByText('Ada Guest').first().click();
        await page.getByRole('dialog', {name: 'Reservation Details'}).getByRole('button', {name: 'Assign table'}).click();
        const question = page.getByRole('dialog', {name: 'Assign Table'});

        await clickTheTable(page, question);
        await signInMember(colleague, await restaurant.addMember({kind: 'hostess'}));
        await (await startBooking(colleague, 'Eve')).getByRole('button', {name: 'Create'}).click();
        await expect(colleague.getByText('Reservation created.')).toBeVisible();
        await question.getByRole('button', {name: 'Assign'}).click();
        await expect(page.getByRole('alert').filter({hasText: 'Table already reserved'})).toBeVisible();
        await expect(question).toHaveCount(0);

        // The second table stands right beside the one in the middle.
        const {width, height} = (await floorPlan(page).boundingBox())!;

        await floorPlan(page).click({position: {x: width / 2 + 180 * Math.min(width / 1000, height / 700), y: height / 2}});
        await expect(question).toContainText('T2');
        await question.getByRole('button', {name: 'Assign'}).click();
        await expect(question).toHaveCount(0);
        await expect.poll(async () => (await restaurant.stored('reservations')).map(({guestName, tableId}) => [guestName.firstName, tableId]).sort())
            .toEqual([['Ada', beside], ['Eve', restaurant.tableId]]);
    });

    for (const isSaved of [true, false]) {
        test(`an answer that got lost ${isSaved ? 'after' : 'before'} the save offers a look and no second save`, async ({page, restaurant}) => {
            test.slow();
            await signIn(page, restaurant);
            const form = await startBooking(page, 'Ada');

            // The booking travels alone. Its answer never comes back, because the whole line is gone by then.
            await page.route(COMMIT, async (route) => {
                await page.context().setOffline(true);

                if (isSaved) await route.fetch();
                await route.abort();
            });
            await form.getByRole('button', {name: 'Create'}).click();
            await expect(form.getByRole('alert').filter({hasText: 'We couldn’t confirm that this was saved'})).toBeVisible({timeout: 90_000});
            await expect(form.getByRole('button', {name: 'Create'})).toBeDisabled();
            await expect(form.getByRole('textbox', {name: 'First Name'})).toHaveValue('Ada');
            expect(await restaurant.stored('reservations')).toHaveLength(isSaved ? 1 : 0);

            await page.unrouteAll();
            await page.context().setOffline(false);
            const look = form.getByRole('button', {name: /Check reservation|Check again/});

            await expect(async () => {
                if (await look.isVisible()) await look.click({timeout: 1_000});
                await expect(look).toHaveCount(0, {timeout: 5_000});
            }).toPass(NOTICED);

            if (!isSaved) {
                await expect(form.getByText('The reservation was not saved.')).toBeVisible();
                await form.getByRole('button', {name: 'Create'}).click();
            }

            await expect(page.getByText('Reservation created.')).toBeVisible(NOTICED);
            expect(await restaurant.stored('reservations')).toHaveLength(1);
        });
    }

    test('a booking that could not be deleted is still there, and the question stays open with the reason', async ({page, restaurant}) => {
        await restaurant.book('Ada Guest');
        const host = await restaurant.addMember({custom: {permissions: {reservations: 15}}});

        await signInMember(page, host);
        await page.goto('/operations/reservations?mode=restaurant');
        await page.getByRole('button', {name: 'Actions for Ada Guest'}).click();
        await page.getByRole('menuitem', {name: 'Delete'}).click();
        const question = page.getByRole('dialog');

        await page.route(COMMIT, (route) => route.fulfill({
            status: 403, contentType: 'application/json', body: JSON.stringify({error: {code: 403, status: 'PERMISSION_DENIED', message: 'secret/path'}}),
        }));
        await question.getByRole('button', {name: 'Delete'}).click();
        await expect(question.getByRole('alert')).toContainText(REFUSED, NOTICED);
        await expect(question.getByRole('alert')).not.toContainText('secret/path');
        expect(await restaurant.stored('reservations')).toHaveLength(1);

        await page.unroute(COMMIT);
        await question.getByRole('button', {name: 'Delete'}).click();
        await expect(question).toBeHidden();
        expect(await restaurant.stored('reservations')).toEqual([]);
    });
});

test('a floor that could not be saved keeps the changes, and saves them once the right is back', async ({page, secondDevice: owner, restaurant}) => {
    const member = await restaurant.addMember({custom: {permissions: {floors: 15, tables: 15}}});
    const turn = async (isActive: boolean) => {
        await owner.goto(`/admin/staff/${member.id}/edit`);
        const person = owner.getByRole('dialog', {name: 'Edit User'});

        await person.getByRole('switch', {name: 'Active'}).setChecked(isActive);
        await person.getByRole('button', {name: 'Save'}).click();
        await expect(person).toBeHidden();
    };

    await signIn(owner, restaurant);
    await signInMember(page, member);
    await page.goto(`/floor-maps/floors/${restaurant.floorId}/edit`);
    await expect(page.getByText('1 table', {exact: true})).toBeVisible();
    const floor = floorPlan(page);
    const {width, height} = (await floor.boundingBox())!;

    await page.getByRole('button', {name: 'Tables and Seating section'}).click();
    await page.getByRole('button', {name: 'Place Round table'}).dragTo(floor, {targetPosition: {x: width / 4, y: height / 2}});
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();

    await turn(false);
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    // The page can say it as well, next to the message about the save.
    await expect(page.getByRole('alert').filter({hasText: REFUSED}).first()).toBeVisible(NOTICED);
    await expect(page.getByText('2 tables', {exact: true})).toBeVisible();
    expect(await restaurant.stored('tables')).toHaveLength(1);

    await turn(true);
    await page.getByRole('button', {name: 'Save', exact: true}).click();
    await expect(page.getByText('No unsaved changes')).toBeVisible();
    expect(await restaurant.stored('tables')).toHaveLength(2);
});

test.describe('the connection', () => {
    test('a lost connection is announced on the page and the notice goes away with it', async ({page, context, restaurant}) => {
        await restaurant.book('Ada Guest');
        await signIn(page, restaurant);
        await page.goto('/operations/reservations?mode=restaurant');
        const guest = page.getByRole('row', {name: /Ada Guest/});
        const notice = page.getByRole('status').filter({hasText: 'You are offline.'});

        await expect(guest).toBeVisible();
        await context.setOffline(true);
        await expect(notice).toBeVisible();
        // What was loaded stays readable.
        await expect(guest).toBeVisible();

        await context.setOffline(false);
        await expect(notice).toHaveCount(0);
        await restaurant.book('Tom Later', {startsIn: 3});
        await expect(page.getByRole('row', {name: /Tom Later/})).toBeVisible(NOTICED);
    });
});

test('a report that cannot be loaded shows no totals, and the right ones after a retry', async ({page, restaurant}) => {
    test.slow();
    const eventId = await restaurant.addEvent({name: 'Jazz night'});

    await restaurant.book('Eve Night', {eventId});
    await signIn(page, restaurant);
    await failFor(page, 'reservations', '__broken__');
    await page.goto('/analytics');
    await expect(page.getByText('Unable to load the report')).toBeVisible(NOTICED);
    await expect(page.getByTestId('analytics-total-value')).toHaveCount(0);

    await page.unroute(DATABASE);
    await page.getByRole('button', {name: 'Retry'}).click();
    await expect(page.getByTestId('analytics-total-value')).toHaveText('1');
});

test.describe('several problems at once', () => {
    test('five refused questions give one message on the page and no window over it, and nothing protected is named', async ({page, restaurant}) => {
        test.slow();
        await restaurant.addEvent({name: 'Secret night', startsIn: -1});
        await restaurant.book('Ada Guest');
        await signIn(page, restaurant);
        await failFor(page, 'events|reservations|tables|floorMaps', 'forbidden');
        await page.goto('/dashboard');
        const refusal = page.getByRole('alert').filter({hasText: REFUSED});

        await expect(refusal).toBeVisible(NOTICED);
        // Long enough for the slowest of the questions, and for the second try of each.
        await page.waitForTimeout(5_000);
        await expect(page.getByText(REFUSED)).toHaveCount(1);
        await expect(page.getByRole('alertdialog')).toHaveCount(0);
        await expect(refusal.getByRole('button', {name: 'Retry'})).toBeEnabled();
        await refusal.getByRole('button', {name: 'Show details'}).click();
        await expect(refusal).toContainText('TT-PERM-001');
        await expect(refusal).not.toContainText(/Secret night|Ada|forbidden|documents/);
        await expect(refusal).not.toContainText(restaurant.organizationId);
    });

    test('a refusal that the page says nothing about opens a window, and its button leads out of it', async ({page, restaurant}) => {
        test.slow();
        await signIn(page, restaurant);
        await failFor(page, 'floorMaps', 'forbidden');
        await page.goto('/operations/events');
        const refusal = page.getByRole('alertdialog', {name: REFUSED});

        await expect(refusal).toBeVisible(NOTICED);
        await refusal.getByRole('button', {name: 'Show details'}).click();
        await expect(refusal).toContainText('TT-PERM-001');
        await expect(refusal).not.toContainText(/forbidden|documents/);
        await page.unroute(DATABASE);
        await refusal.getByRole('button', {name: 'Go to Dashboard'}).click();
        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.getByRole('alertdialog')).toHaveCount(0);
    });

    test('whoever logs in next on this device sees nothing of it', async ({page, restaurant}) => {
        test.slow();
        const next = await restaurant.addMember({kind: 'manager'});

        await signIn(page, restaurant);
        await breakTheEvents(page);
        const reference = await readReference(page);

        await page.unroute(DATABASE);
        await openMenu(page);
        await page.getByRole('button', {name: 'Log Out', exact: true}).click();
        await submitLogin(page, next.email, next.password);
        await page.waitForURL('**/dashboard');
        await openMenu(page);
        await page.getByRole('button', {name: 'Toggle Operations section'}).or(page.getByTestId('events-nav-link')).first().click();

        if (!page.url().includes('/events')) await page.getByTestId('events-nav-link').click();
        await expect(page.getByRole('tab', {name: 'Upcoming'})).toBeVisible();
        await expect(page.getByText('Unable to load the events')).toHaveCount(0);
        await expect(page.getByText(reference)).toHaveCount(0);
    });
});

async function readReference(page: Page): Promise<string> {
    await page.getByRole('button', {name: 'Show details'}).click();

    return (await page.getByText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/).innerText()).trim();
}

/** How well the text can be told from what is behind it, as WCAG counts it. */
async function contrastOf(text: Locator): Promise<number> {
    return text.evaluate((element) => {
        const canvas = document.createElement('canvas').getContext('2d', {willReadFrequently: true})!;
        const layers: string[] = [];

        for (let at: Element | null = element; at; at = at.parentElement) layers.unshift(getComputedStyle(at).backgroundColor);
        const paint = (colors: string[]) => {
            for (const color of colors) {
                canvas.fillStyle = color;
                canvas.fillRect(0, 0, 1, 1);
            }
            const [red, green, blue] = [...canvas.getImageData(0, 0, 1, 1).data].map((value) => {
                const part = value / 255;

                return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
            });

            return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
        };
        const behind = paint(layers);
        const front = paint([getComputedStyle(element).color]);

        return (Math.max(front, behind) + 0.05) / (Math.min(front, behind) + 0.05);
    });
}

test.describe('the details for support', () => {
    test('open and close with the keyboard alone, and are copied without anything about people or places', async ({page, restaurant}) => {
        await watchClipboard(page);
        await signIn(page, restaurant);
        await breakTheEvents(page);
        const details = page.getByRole('button', {name: 'Show details'});

        await expect(page.getByText('TT-DB-005')).toHaveCount(0);
        await page.getByRole('button', {name: 'Go Back'}).focus();
        await page.keyboard.press('Tab');
        await expect(details).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByText('TT-DB-005')).toBeVisible();
        const reference = (await page.getByText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/).innerText()).trim();

        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', {name: 'Copy details'})).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.getByRole('button', {name: 'Copied'})).toBeVisible();
        const [text] = await copied(page);

        expect(text).toContain('Error code: TT-DB-005');
        expect(text).toContain(`Reference: ${reference}`);

        for (const secret of [restaurant.email, restaurant.organizationId, restaurant.venueId, restaurant.groupName, 'Olga', '__broken__', 'http', 'documents/']) {
            expect(text).not.toContain(secret);
        }

        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Enter');
        await expect(page.getByText('TT-DB-005')).toHaveCount(0);
    });

    test('stay open when the app starts without a connection, whatever it still tries in the background', async ({page, restaurant}) => {
        test.slow();
        await signIn(page, restaurant);
        await page.route(DATABASE, (route) => route.abort());
        await page.reload();
        await page.getByRole('button', {name: 'Show details'}).click(NOTICED);
        const reference = await page.getByText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/).innerText();

        // The app prepares the default roles 2 seconds after the page has settled, and asks for the account there too.
        await page.waitForTimeout(6_000);
        await expect(page.getByText(reference)).toBeVisible();

        await page.unroute(DATABASE);
        await page.getByRole('button', {name: 'Retry'}).click();
        await expect(page.getByRole('heading', {name: 'Overview'})).toBeVisible(NOTICED);
    });

    test('a browser that refuses to copy is not passed off as a success', async ({page, restaurant}) => {
        await watchClipboard(page, false);
        await signIn(page, restaurant);
        await breakTheEvents(page);
        await page.getByRole('button', {name: 'Show details'}).click();
        await page.getByRole('button', {name: 'Copy details'}).click();
        await expect(page.getByRole('button', {name: 'Could not copy'})).toBeVisible();
        await expect(page.getByText('Copied')).toHaveCount(0);
        // They can still be read out or selected.
        await expect(page.getByText('TT-DB-005')).toBeVisible();
    });

    for (const theme of ['light', 'dark']) {
        test(`fit on the smallest phone and can be read in the ${theme} theme`, async ({page, restaurant}) => {
            await page.addInitScript((name) => localStorage.setItem('tabletune.theme', name), theme);
            await signIn(page, restaurant);
            await page.setViewportSize({width: 320, height: 640});
            await breakTheEvents(page);
            await page.getByRole('button', {name: 'Show details'}).click();

            for (const button of ['Retry', 'Hide details', 'Copy details']) {
                expect((await page.getByRole('button', {name: button}).boundingBox())!.height, button).toBeGreaterThanOrEqual(44);
            }

            for (const text of [page.getByText('Unable to load the events'), page.getByText('TT-DB-005'), page.getByText('Error code'), page.getByText(/Share these details/)]) {
                await text.scrollIntoViewIfNeeded();
                await expect(text).toBeInViewport();
                await expect.poll(() => contrastOf(text)).toBeGreaterThanOrEqual(4.5);
            }
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
        });
    }
});
