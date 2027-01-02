import {randomUUID} from 'node:crypto';

import {getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp, type DocumentData, type DocumentReference, type Query} from 'firebase-admin/firestore';

import type {CrudPermissionMap, CapabilityMap, EventStatus, Payment, PlanId, ReservationStatus, RoleKind, SupportTopic, TableShape} from '@/types/firestore';
import {DEFAULT_ROLE_KIND_LABELS, DEFAULT_ROLE_KINDS, DEFAULT_ROLE_MASK_BY_KIND, defaultRoleDocId} from '@modules/permissions/constants/roleCatalog';
import {summarizePayments} from '@/utils/paymentSummary';

const PROJECT = 'demo-tabletune';
const PASSWORD = 'Only-for-the-emulator-1';
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const HOUR = 60 * 60 * 1000;

export const VENUE = 'Test restaurant';
const ROOM = {width: 1000, height: 700};

for (const name of ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST']) {
    if (!/^(localhost|127\.0\.0\.1):\d+$/.test(process.env[name] ?? '')) {
        throw new Error(`${name} does not name a local emulator. Run these tests with "npm run test:e2e".`);
    }
}

const app = getApps()[0] ?? initializeApp({projectId: PROJECT});
const auth = getAuth(app);
const db = getFirestore(app);
const authUrl = `http://${process.env['FIREBASE_AUTH_EMULATOR_HOST']}`;

export async function getPasswordResetCode(email: string): Promise<string> {
    const {oobCodes} = await (await fetch(`${authUrl}/emulator/v1/projects/${PROJECT}/oobCodes`)).json() as
        {oobCodes: {email: string; oobCode: string; requestType: string}[]};
    const code = oobCodes.findLast((sent) => sent.email === email && sent.requestType === 'PASSWORD_RESET')?.oobCode;

    if (!code) throw new Error('The local Auth emulator did not issue a password reset link.');

    return code;
}

/** The login of an address as Firebase holds it, or nothing. */
export async function findLogin(email: string): Promise<{id: string} | undefined> {
    const {users: [found]} = await auth.getUsers([{email}]);

    return found && {id: found.uid};
}

/** Not with a `bulkWriter()`: that one throws when the clock of the computer is set back, which WSL does all the time. */
async function deleteAll(refs: DocumentReference[]): Promise<void> {
    for (let from = 0; from < refs.length; from += 400) {
        const batch = db.batch();

        for (const ref of refs.slice(from, from + 400)) batch.delete(ref);
        await batch.commit();
    }
}

type OrganizationCollection = 'events' | 'floorMaps' | 'guestProfiles' | 'reservations' | 'roles' | 'users' | 'venues';

export interface Account {
    id: string;
    email: string;
    password: string;
}

interface MemberOptions {
    firstName?: string;
    lastName?: string;
    /** One of the default roles, with the permissions it ships with. */
    kind?: RoleKind;
    /** A role of the owner's own making instead. What is not named is not allowed. */
    custom?: {permissions?: CrudPermissionMap; capabilities?: CapabilityMap};
    venueIds?: string[];
    isActive?: boolean;
    /** What the email ends with. Logins from before everybody had a real email end in `luminus.org` or `.invalid`, and the
     * profile has the address without `.invalid`. */
    emailEnding?: string;
}

interface EventOptions {
    name?: string;
    status?: EventStatus;
    /** In hours from now. */
    startsIn?: number;
    lasts?: number;
    venueId?: string;
    floorId?: string;
}

interface BookingOptions {
    status?: ReservationStatus;
    tableId?: string | null;
    guestsCount?: number;
    /** In hours from now. */
    startsIn?: number;
    /** Hours the guests stay. Only for the restaurant. */
    lasts?: number;
    /** When the booking was written down, in hours from now. */
    createdIn?: number;
    /** Books for this event instead of for the restaurant. */
    eventId?: string;
    phoneNumber?: string;
    /** Such as `Walk-in`. */
    tag?: string;
    /** Id of the team member who took the booking; the owner unless named. */
    takenBy?: string;
    /** For a second booking of somebody who is already in the guest book. */
    guestId?: string;
}

/** An organization of its own for every test: an owner and an open restaurant with one table in the middle of the room. */
export interface Restaurant extends Account {
    /** The organization and its owner share one id, as in the app. */
    organizationId: string;
    /** The name of the organization, as the admin of TableTune sees it. */
    groupName: string;
    venueId: string;
    floorId: string;
    tableId: string;
    /** The working day of the restaurant. */
    today: string;
    /** What the database holds, read past the app and its security rules. */
    stored: (collection: OrganizationCollection | 'tables') => Promise<DocumentData[]>;
    /** The record of the organization: its trial, plan and pause. */
    organization: () => Promise<DocumentData | undefined>;
    /** Puts the organization on a free trial with this many days to go. Below zero it is over. */
    onTrial: (daysLeft: number) => Promise<void>;
    /** What the admin does with Pause. */
    pause: () => Promise<void>;
    /** Moves the approval into the past, for an owner who logs in late. */
    approvedDaysAgo: (days: number) => Promise<void>;
    addMember: (options?: MemberOptions) => Promise<Account & {roleId: string}>;
    addVenue: (name: string, options?: {dayToDayBusiness?: boolean}) => Promise<{venueId: string; floorId: string; tableId: string}>;
    /** `wasBooked` for a table that somebody had before. For any other the app looks up all its bookings when it is booked first. */
    addTable: (label: string, options?: {capacity?: number; positionX?: number; positionY?: number; wasBooked?: boolean; shape?: TableShape}) => Promise<string>;
    addEvent: (options?: EventOptions) => Promise<string>;
    /** An upper floor without tables, on the floor map in use. */
    addSecondFloor: () => Promise<void>;
    cancelEvent: (eventId: string) => Promise<void>;
    book: (guest: string, options?: BookingOptions) => Promise<string>;
    /** Deletes everything the test left behind. */
    close: () => Promise<void>;
}

/** The venue lives in a time zone where it is about noon now, so that a test never runs into closing time or midnight. */
function zoneAtNoon(): {timeZone: string; offset: number} {
    const offset = 12 - new Date().getUTCHours();

    // These names count the other way round: Etc/GMT-5 is five hours ahead of Greenwich.
    return {offset, timeZone: offset === 0 ? 'UTC' : `Etc/GMT${offset > 0 ? '-' : '+'}${Math.abs(offset)}`};
}

/** `isNew` leaves what an approval makes: the owner still has to log in for the first time and set up everything. */
export async function openRestaurant({isNew = false} = {}): Promise<Restaurant> {
    const id = randomUUID();
    const organizationId = `owner-${id}`;
    const email = `${id}@tabletune.test`;
    const {timeZone, offset} = zoneAtNoon();
    const dates = () => ({createdAt: Timestamp.now(), updatedAt: Timestamp.now()});
    /** What the clock on the wall of the venue shows, some hours from now. */
    const wallClock = (hours: number) => new Date(Date.now() + (offset + hours) * HOUR).toISOString().slice(0, 16);
    const today = wallClock(0).slice(0, 10);
    const serviceHours = Object.fromEntries(DAYS.map((day) => [day, [{opens: '08:00', closes: '23:00'}]]));
    const accounts = [organizationId];
    /** Its own name, so that the admin finds it among the others. */
    const groupName = `Test group ${id.slice(0, 8)}`;

    const addVenue: Restaurant['addVenue'] = async (name, {dayToDayBusiness = true} = {}) => {
        const [venueId, floorId, tableId] = ['venue', 'floor', 'table'].map((kind) => `${kind}-${randomUUID()}`) as [string, string, string];
        const batch = db.batch();

        batch.set(db.doc(`venues/${venueId}`), {organizationId, name, type: 'restaurant', address: '1 Test Street', ownerId: organizationId,
            active: true, dayToDayBusiness, timeZone, serviceHours, ...dates()});
        batch.set(db.doc(`floorMaps/${floorId}`), {organizationId, venueId, name: 'Dining Room', activeMap: true, canvasWidth: ROOM.width,
            canvasHeight: ROOM.height, gridStep: 20, backgroundColor: '#ffffff', createdBy: organizationId, ...dates()});
        batch.set(db.doc(`tables/${tableId}`), {venueId, floorMapId: floorId, label: 'T1', capacity: 4, shape: 'square',
            positionX: ROOM.width / 2 - 60, positionY: ROOM.height / 2 - 60, width: 120, height: 120, rotation: 0, diameter: null, ...dates()});
        await batch.commit();

        return {venueId, floorId, tableId};
    };

    await auth.createUser({uid: organizationId, email, password: PASSWORD, emailVerified: true});
    const {venueId, floorId, tableId} = isNew ? {venueId: '', floorId: '', tableId: ''} : await addVenue(VENUE);

    const batch = db.batch();

    batch.set(db.doc(`organizations/${organizationId}`), {name: groupName, status: isNew ? 'trial' : 'active', ownerId: organizationId, trialDays: 30,
        trialStartedAt: null, pausedAt: null, plan: isNew ? null : 'pro', requestedPlan: null, planRequestedAt: null, requestedAt: null,
        createdBy: organizationId, ...dates()});
    batch.set(db.doc(`users/${organizationId}`), {uid: organizationId, organizationId, firstName: 'Olga', lastName: 'Owner', email, phoneNumber: null,
        role: 'venue_owner', venueIds: isNew ? [] : [venueId], isActive: true, createdBy: null, updatedBy: null, ...dates()});

    // The app makes the default roles itself at the first login.
    if (!isNew) {
        for (const kind of DEFAULT_ROLE_KINDS) {
            batch.set(db.doc(`roles/${defaultRoleDocId(organizationId, kind)}`), {organizationId, kind, name: DEFAULT_ROLE_KIND_LABELS[kind], description: '',
                ...DEFAULT_ROLE_MASK_BY_KIND[kind], createdBy: null, updatedBy: null, ...dates()});
        }
    }
    await batch.commit();

    const scoped = (collection: string): Query => db.collection(collection).where('organizationId', '==', organizationId);
    const venueIds = async () => (await scoped('venues').get()).docs.map((doc) => doc.id);
    const tables = async () => (await Promise.all((await venueIds()).map(async (venue) => (await db.collection('tables').where('venueId', '==', venue).get()).docs))).flat();

    return {
        id: organizationId, email, password: PASSWORD, organizationId, groupName, venueId, floorId, tableId, today, addVenue,

        stored: async (collection) => (collection === 'tables' ? await tables() : (await scoped(collection).get()).docs).map((doc) => ({id: doc.id, ...doc.data()})),

        organization: async () => (await db.doc(`organizations/${organizationId}`).get()).data(),

        // Half a day less, so that the number stays the same while the test runs.
        onTrial: async (daysLeft) => {
            await db.doc(`organizations/${organizationId}`).update({status: 'trial', plan: null, trialDays: 30,
                trialStartedAt: Timestamp.fromMillis(Date.now() - (30.5 - daysLeft) * 24 * HOUR)});
        },

        pause: async () => { await db.doc(`organizations/${organizationId}`).update({pausedAt: Timestamp.now()}); },

        approvedDaysAgo: async (days) => {
            await db.doc(`organizations/${organizationId}`).update({createdAt: Timestamp.fromMillis(Date.now() - days * 24 * HOUR)});
        },

        addMember: async ({firstName = 'Mia', lastName = 'Member', kind = 'staff', custom, venueIds: assigned = [venueId], isActive = true, emailEnding = 'tabletune.test'} = {}) => {
            const memberId = `member-${randomUUID()}`;
            const member = {id: memberId, email: `${memberId}@${emailEnding}`, password: PASSWORD};
            const roleId = custom ? `role-${memberId}` : defaultRoleDocId(organizationId, kind);

            await auth.createUser({uid: memberId, email: member.email, password: PASSWORD, emailVerified: true});
            accounts.push(memberId);

            if (custom) {
                await db.doc(`roles/${roleId}`).set({organizationId, name: 'Custom role', description: '', permissions: custom.permissions ?? {},
                    capabilities: {'dashboard.view': true, ...custom.capabilities}, createdBy: organizationId, updatedBy: null, ...dates()});
            }
            await db.doc(`users/${memberId}`).set({uid: memberId, organizationId, firstName, lastName, email: member.email.replace(/\.invalid$/, ''), phoneNumber: null,
                role: custom ? 'staff' : kind, roleId, venueIds: assigned, isActive, createdBy: organizationId, updatedBy: null, ...dates()});

            return {...member, roleId};
        },

        addTable: async (label, {capacity = 4, positionX = 80, positionY = 80, wasBooked = false, shape = 'square'} = {}) => {
            const table = db.collection('tables').doc();

            await table.set({venueId, floorMapId: floorId, label, capacity, shape, positionX, positionY, width: 120, height: 120, rotation: 0,
                diameter: null, ...dates()});

            if (wasBooked) {
                await db.doc(`reservationTableLocks/${table.id}`).set({organizationId, venueId, revision: 1, lastReservationId: 'earlier', entries: {}, ...dates()});
            }

            return table.id;
        },

        addEvent: async ({name = 'Jazz night', status = 'confirmed', startsIn = 2, lasts = 4, venueId: at = venueId, floorId: floor = floorId} = {}) => {
            const event = db.collection('events').doc();

            await event.set({organizationId, venueId: at, name, description: '', startDate: `${wallClock(startsIn)}:00`, endDate: `${wallClock(startsIn + lasts)}:00`,
                status, category: 'Live Music', entryPrice: 0, coverImageUrl: null, floorMapSnapshotId: floor, ...dates()});

            return event.id;
        },

        addSecondFloor: async () => {
            await db.doc(`floorMaps/${floorId}`).update({updatedAt: Timestamp.now(), secondLevel: {canvasWidth: ROOM.width, canvasHeight: ROOM.height,
                gridStep: 20, backgroundColor: '#333333', structureElements: [], decorElements: [], objectOrder: []}});
        },
        cancelEvent: async (eventId) => { await db.doc(`events/${eventId}`).update({status: 'cancelled', updatedAt: Timestamp.now()}); },

        book: async (guest, {status = 'confirmed', tableId: at = tableId, guestsCount = 2, startsIn = 0, lasts = 2, createdIn = 0, eventId, phoneNumber, tag = null, takenBy = organizationId, guestId = randomUUID()} = {}) => {
            const reservation = db.collection('reservations').doc();
            const [firstName, lastName] = guest.split(' ');
            const startsAt = Date.now() + startsIn * HOUR;
            const [date, time] = wallClock(startsIn).split('T');
            const kind = eventId
                ? {eventId, date, time}
                : {bookingType: 'service', bookingSource: 'floor', eventId: null, serviceDate: date, startsAt: Timestamp.fromMillis(startsAt),
                    endsAt: Timestamp.fromMillis(startsAt + lasts * HOUR)};

            await db.doc(`guestProfiles/${guestId}`).set({organizationId, firstName, lastName, email: '', phoneNumber: phoneNumber ?? null, notes: '', tags: [], ...dates()});
            await reservation.set({...kind, organizationId, venueId, status, guestId, guestName: {firstName, lastName}, tableId: at, guestsCount, deposit: 0, depositCurrency: '', notes: '',
                tag, reservedBy: takenBy, createdBy: takenBy, ...dates(), createdAt: Timestamp.fromMillis(Date.now() + createdIn * HOUR)});

            return reservation.id;
        },

        close: async () => {
            const collections = ['events', 'eventFloorMaps', 'floorMaps', 'guestProfiles', 'reservations', 'reservationTableLocks', 'activity_logs', 'users', 'roles',
                'supportMessages'];
            const found = await Promise.all([tables(), ...collections.map(async (collection) => (await scoped(collection).get()).docs)]);
            const members = (await scoped('users').get()).docs.map((doc) => doc.id);
            const venues = (await scoped('venues').get()).docs;

            await deleteAll([...[...found.flat(), ...venues].map((doc) => doc.ref),
                ...['organizations', 'payments'].map((collection) => db.doc(`${collection}/${organizationId}`))]);
            await auth.deleteUsers([...new Set([...accounts, ...members])]);
        },
    };
}

/** Every date in days from now, so that no test depends on the calendar. */
export interface CustomerOptions {
    createdIn?: number;
    /** When the owner logged in first. Without it the free days have not begun. */
    trialStartedIn?: number;
    /** On this plan, without an end date. */
    plan?: PlanId;
    pausedIn?: number;
    asksForPlan?: PlanId;
    asksForDeletion?: boolean;
    /** The welcome message went out, unless this is `false`. */
    isWelcomed?: boolean;
    payments?: {paidIn: number; paidUntil: number; amount: number; months?: number}[];
}

const inDays = (days: number) => Timestamp.fromMillis(Date.now() + days * 24 * HOUR);

/** The one who runs TableTune, and what reaches them from the outside. */
export interface Admin extends Account {
    /** Sends the form on the website. */
    requestAccount: (organization: string) => Promise<{email: string}>;
    /** Opens the link in the email that Firebase sent, and chooses a password there. */
    choosePassword: (email: string) => Promise<string>;
    /** A login that anybody could make, without TableTune knowing about it. */
    addStranger: () => Promise<Account>;
    /** The organization with this name, read past the app and its security rules. */
    organization: (name: string) => Promise<DocumentData | undefined>;
    /** A customer without a login or a venue, for the lists and numbers of Administration. Returns its id. */
    addCustomer: (name: string, options?: CustomerOptions) => Promise<string>;
    /** Writes the summary of all payments that the app makes with the first payment. From then on the app keeps it up to date. */
    addPaymentSummary: () => Promise<void>;
    /** Writes what "Send a message" writes. */
    addSupportMessage: (text: string, topic?: SupportTopic) => Promise<void>;
    /** Every record of this admin that the Overview counts, as the database holds it. */
    records: () => Promise<Record<string, DocumentData[]>>;
    /** Writes what the app of an owner writes on choosing a plan. */
    choosePlan: (organizationId: string, plan: PlanId) => Promise<void>;
    close: () => Promise<void>;
}

export async function openAdmin(): Promise<Admin> {
    const id = `admin-${randomUUID()}`;
    const email = `${id}@tabletune.test`;
    const accounts = [id];
    const requests: string[] = [];
    const messages: DocumentReference[] = [];
    const paymentSummary = db.doc(`payments/~summary-${id}`);
    const ownCustomers = async () => (await db.collection('organizations').where('createdBy', '==', id).get()).docs;
    const addAccount = async (uid: string): Promise<Account> => {
        await auth.createUser({uid, email: `${uid}@tabletune.test`, password: PASSWORD, emailVerified: true});

        return {id: uid, email: `${uid}@tabletune.test`, password: PASSWORD};
    };

    await addAccount(id);
    // No organization: this account is made by hand in Firebase.
    await db.doc(`users/${id}`).set({uid: id, firstName: 'Ada', lastName: 'Admin', email, role: 'super_admin', isActive: true});

    return {
        id, email, password: PASSWORD,

        requestAccount: async (organization) => {
            const requestId = randomUUID();
            const owner = `${requestId}@tabletune.test`;

            requests.push(requestId);
            await db.doc(`registrationRequests/${requestId}`).set({firstName: 'Elena', lastName: 'Rossi', email: owner, organization, status: 'pending',
                environment: 'staging', createdAt: Timestamp.now(), seededBy: id});

            return {email: owner};
        },

        choosePassword: async (address) => {
            const code = await getPasswordResetCode(address);
            const answer = await fetch(`${authUrl}/identitytoolkit.googleapis.com/v1/accounts:resetPassword?key=demo`, {
                method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({oobCode: code, newPassword: PASSWORD}),
            });

            if (!answer.ok) throw new Error(`No password email reached ${address}.`);

            return PASSWORD;
        },

        addStranger: async () => {
            const stranger = await addAccount(`stranger-${randomUUID()}`);

            accounts.push(stranger.id);

            return stranger;
        },

        organization: async (name) => {
            const [found] = (await db.collection('organizations').where('name', '==', name).get()).docs;

            return found && {id: found.id, ...found.data()};
        },

        addCustomer: async (name, {createdIn = -60, trialStartedIn, plan, pausedIn, asksForPlan, asksForDeletion = false, isWelcomed = true, payments = []} = {}) => {
            const customerId = `customer-${randomUUID()}`;
            const batch = db.batch();

            batch.set(db.doc(`organizations/${customerId}`), {name, ownerId: customerId,
                status: plan ? 'active' : 'trial', plan: plan ?? null, trialDays: 30, trialStartedAt: trialStartedIn === undefined ? null : inDays(trialStartedIn),
                pausedAt: pausedIn === undefined ? null : inDays(pausedIn), requestedPlan: asksForPlan ?? null, planRequestedAt: asksForPlan ? Timestamp.now() : null,
                deletionRequestedAt: asksForDeletion ? Timestamp.now() : null, requestedAt: null, welcomeSentAt: isWelcomed ? inDays(createdIn) : null,
                createdBy: id, createdAt: inDays(createdIn), updatedAt: Timestamp.now()});
            batch.set(db.doc(`users/${customerId}`), {uid: customerId, organizationId: customerId, firstName: 'Olga', lastName: 'Owner', email: `${customerId}@tabletune.test`,
                phoneNumber: null, role: 'venue_owner', venueIds: [], isActive: true, createdBy: null, updatedBy: null, createdAt: inDays(createdIn), updatedAt: Timestamp.now()});

            if (payments.length > 0) {
                batch.set(db.doc(`payments/${customerId}`), {organizationName: name, seededBy: id, updatedAt: Timestamp.now(),
                    entries: payments.map(({paidIn, paidUntil, amount, months = 1}) => ({id: randomUUID(), plan: plan ?? null, amount, months,
                        paidAt: inDays(paidIn), paidUntil: inDays(paidUntil), note: null}))});
            }
            await batch.commit();

            return customerId;
        },

        addPaymentSummary: async () => {
            const stored = (await db.collection('payments').where('seededBy', '==', id).get()).docs;
            const toText = (time: Timestamp) => time.toDate().toISOString();
            const {paidUntilByCustomer, centsByQuarter} = summarizePayments(stored.map((doc) => ({id: doc.id, organizationName: '',
                entries: (doc.get('entries') as DocumentData[]).map((entry) => ({...entry, paidAt: toText(entry['paidAt']), paidUntil: toText(entry['paidUntil'])}) as Payment)})));

            await paymentSummary.set({centsByQuarter, updatedAt: Timestamp.now(), seededBy: id,
                paidUntilByCustomer: Object.fromEntries(Object.entries(paidUntilByCustomer).map(([customer, time]) => [customer, Timestamp.fromDate(new Date(time))]))});
        },

        addSupportMessage: async (text, topic = 'question') => {
            const message = db.collection('supportMessages').doc();

            messages.push(message);
            await message.set({topic, text, contact: 'guest@tabletune.test', senderId: id, senderName: 'Olga Owner', account: email, role: 'venue_owner', organizationId: null,
                venueName: null, page: '/dashboard', device: 'Test', appVersion: null, status: 'new', createdAt: Timestamp.now(), seededBy: id});
        },

        records: async () => Object.fromEntries(await Promise.all(Object.entries({
            organizations: 'createdBy', payments: 'seededBy', registrationRequests: 'seededBy', supportMessages: 'seededBy',
        }).map(async ([collection, field]) => [collection,
            (await db.collection(collection).where(field, '==', id).get()).docs.map((doc) => ({id: doc.id, ...doc.data()}))] as const))),

        choosePlan: async (organizationId, plan) => {
            await db.doc(`organizations/${organizationId}`).update({requestedPlan: plan, planRequestedAt: Timestamp.now()});
        },

        close: async () => {
            const customers = await ownCustomers();
            const theirs = await Promise.all(customers.flatMap((customer) => ['users', 'roles', 'venues'].map(async (collection) =>
                (await db.collection(collection).where('organizationId', '==', customer.id).get()).docs)));

            await deleteAll([...[...customers, ...theirs.flat()].map((doc) => doc.ref), ...messages, paymentSummary, ...customers.map((customer) => db.doc(`payments/${customer.id}`)),
                ...requests.map((requestId) => db.doc(`registrationRequests/${requestId}`)), db.doc(`users/${id}`)]);
            const logins = [...accounts, ...customers.map((customer) => customer.id)];

            // Firebase takes a thousand at once.
            for (let from = 0; from < logins.length; from += 1000) await auth.deleteUsers(logins.slice(from, from + 1000));
        },
    };
}
