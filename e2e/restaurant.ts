import {randomUUID} from 'node:crypto';

import {test as base, expect, type Page} from '@playwright/test';
import {getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp, type DocumentData} from 'firebase-admin/firestore';

const PROJECT = 'demo-tabletune';
const PASSWORD = 'Only-for-the-emulator-1';
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const VENUE = 'Test restaurant';
const ROOM = {width: 1000, height: 700};

for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env[name] ?? '')) {
        throw new Error(`${name} does not name a local emulator. Run these tests with "npm run test:e2e".`);
    }
}

const app = getApps()[0] ?? initializeApp({projectId: PROJECT});
const auth = getAuth(app);
const db = getFirestore(app);

/** A time zone where it is about noon now, so that a test never runs into closing time or midnight. */
function zoneAtNoon(): string {
    const offset = 12 - new Date().getUTCHours();

    // These names count the other way round: Etc/GMT-5 is five hours ahead of Greenwich.
    return offset === 0 ? 'UTC' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`;
}

export interface Restaurant {
    email: string;
    password: string;
    floorId: string;
    tableId: string;
    /** What the database holds, read past the app and its security rules. */
    stored: (collection: 'reservations' | 'tables') => Promise<DocumentData[]>;
    book: (guest: string) => Promise<string>;
}

/** An organization of its own for every test: an owner, an open restaurant and one table in the middle of the room. */
async function openRestaurant(): Promise<Restaurant> {
    const id = randomUUID();
    const [ownerId, venueId, floorId, tableId] = ['owner', 'venue', 'floor', 'table'].map((kind) => `${kind}-${id}`) as [string, string, string, string];
    const email = `${id}@tabletune.test`;
    const timeZone = zoneAtNoon();
    const dates = {createdAt: Timestamp.now(), updatedAt: Timestamp.now()};
    const scope = {organizationId: ownerId, venueId};
    const today = new Date().toLocaleDateString('en-CA', {timeZone});
    const serviceHours = Object.fromEntries(DAYS.map((day) => [day, [{opens: '08:00', closes: '23:00'}]]));

    await auth.createUser({uid: ownerId, email, password: PASSWORD, emailVerified: true});
    const batch = db.batch();

    batch.set(db.doc(`organizations/${ownerId}`), {name: 'Test group', slug: id, type: 'restaurant', status: 'active', ownerId, createdBy: ownerId,
        trialEndsAt: null, ...dates});
    batch.set(db.doc(`users/${ownerId}`), {uid: ownerId, organizationId: ownerId, firstName: 'Olga', lastName: 'Owner', email, phoneNumber: null,
        role: 'venue_owner', venueIds: [venueId], isActive: true, createdBy: null, updatedBy: null, ...dates});
    batch.set(db.doc(`venues/${venueId}`), {organizationId: ownerId, name: VENUE, type: 'restaurant', address: '1 Test Street', ownerId,
        active: true, dayToDayBusiness: true, timeZone, serviceHours, ...dates});
    batch.set(db.doc(`floorMaps/${floorId}`), {...scope, name: 'Dining Room', activeMap: true, canvasWidth: ROOM.width, canvasHeight: ROOM.height,
        gridStep: 20, backgroundColor: '#ffffff', createdBy: ownerId, ...dates});
    batch.set(db.doc(`tables/${tableId}`), {venueId, floorMapId: floorId, label: 'T1', capacity: 4, shape: 'square',
        positionX: ROOM.width / 2 - 60, positionY: ROOM.height / 2 - 60, width: 120, height: 120, rotation: 0, ...dates});
    await batch.commit();

    return {
        email, password: PASSWORD, floorId, tableId,
        stored: async (collection) => (await db.collection(collection).where('venueId', '==', venueId).get()).docs.map((doc) => ({id: doc.id, ...doc.data()})),
        book: async (guest) => {
            const guestId = randomUUID();
            const reservation = db.collection('reservations').doc();
            const startsAt = Timestamp.now();
            const endsAt = Timestamp.fromMillis(startsAt.toMillis() + 2 * 60 * 60 * 1000);
            const entry = {bookingType: 'service', eventId: null, serviceDate: today, startsAt, endsAt, status: 'confirmed'};
            const [firstName, lastName] = guest.split(' ');

            await db.doc(`guestProfiles/${guestId}`).set({organizationId: ownerId, firstName, lastName, email: '', phoneNumber: null, notes: '', tags: [], ...dates});
            await reservation.set({...scope, ...entry, bookingSource: 'floor', guestId, tableId, guestsCount: 2, deposit: 0, depositCurrency: '',
                notes: '', tag: null, reservedBy: ownerId, createdBy: ownerId, ...dates});

            return reservation.id;
        },
    };
}

export async function submitLogin(page: Page, email: string, password: string): Promise<void> {
    await page.getByRole('textbox', {name: 'Email Address'}).fill(email);
    await page.getByRole('textbox', {name: 'Password'}).fill(password);
    await page.getByRole('button', {name: 'Log In'}).click();
}

export async function signIn(page: Page, {email, password}: Pick<Restaurant, 'email' | 'password'>): Promise<void> {
    await page.goto('/');
    await submitLogin(page, email, password);
    await chooseVenue(page);
}

/** An owner picks the venue to work on once per browser. */
export async function chooseVenue(page: Page): Promise<void> {
    await page.getByRole('cell', {name: VENUE}).click();
    await page.waitForURL('**/dashboard');
}

/** Konva stacks several canvases in this frame. */
export const floorPlan = (page: Page) => page.locator('.konvajs-content');

/** Opens the only table, which stands in the middle of the room; a floor is always shown centred. */
export async function openTheTable(page: Page): Promise<void> {
    // The floor may still be finding its size when it first appears.
    await expect(async () => {
        await floorPlan(page).click({timeout: 2_000});
        await expect(page.getByRole('dialog')).toBeVisible({timeout: 2_000});
    }).toPass({timeout: 20_000});
}

export const test = base.extend<{restaurant: Restaurant}>({
    // eslint-disable-next-line no-empty-pattern -- Playwright reads from this pattern which other fixtures are needed.
    restaurant: async ({}, provide) => {
        await provide(await openRestaurant());
    },
});

export {expect};
