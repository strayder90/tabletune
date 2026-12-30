import {getApps, initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp, type DocumentData} from 'firebase-admin/firestore';

import {watchEventsByVenue} from '@/services/events';
import {watchOrganization} from '@/services/organizations';
import {createReservation, createServiceReservation, updateReservation, updateServiceReservation, watchReservationsByEvent, watchServiceReservations} from '@/services/reservations';
import {watchTablesByFloorMap} from '@/services/tables';
import {getUser} from '@/services/users';
import {getVenue} from '@/services/venues';
import type {Watch} from '@/services/liveReads';
import type {ScheduleReservation} from '@/types/firestore';
import {DEFAULT_ROLE_KIND_LABELS, DEFAULT_ROLE_KINDS, DEFAULT_ROLE_MASK_BY_KIND, defaultRoleDocId} from '@modules/permissions/constants/roleCatalog';

import {connect, type Client} from './clients';
import {chooseTarget} from './target';
import {writeAll} from './write';

/** People who look at one venue at the same time. The largest plan has 80 in five venues. */
const TEAM = 16;
/** A restaurant has 100 bookings on its list of today, a club has 300 for tonight. */
const BOOKINGS = {restaurant: 100, club: 300};
const PASSWORD = 'Only-for-load-tests-1';
const HOUR = 3_600_000;
const target = chooseTarget(process.env);
const app = getApps()[0] ?? initializeApp({projectId: target.projectId});
const db = getFirestore(app);
/** Every venue is in UTC. */
const today = new Date().toISOString().slice(0, 10);

export interface Workplace {
    organizationId: string;
    venueId: string;
    floorId: string;
    /** Every second organization is a club with one large event tonight, the others are restaurants. */
    eventId: string | null;
    tables: string[];
}

interface Account {
    id: string;
    email: string;
    password: string;
    venue: Workplace;
    tableId: string;
}

function venueOf(index: number): Workplace {
    const organizationId = `m${target.machine}-org${index}`;

    return {organizationId, venueId: organizationId + '-venue', floorId: organizationId + '-floor', eventId: index % 2 ? organizationId + '-event' : null,
        tables: Array.from({length: TEAM + 4}, (_, table) => `${organizationId}-t${table}`)};
}

const bookingsOf = ({eventId}: Workplace) => eventId ? BOOKINGS.club : BOOKINGS.restaurant;
const dayOf = ({organizationId, venueId, eventId}: Workplace): DocumentData => eventId
    ? {organizationId, venueId, eventId, date: today, time: '20:00'}
    : {organizationId, venueId, eventId: null, bookingType: 'service', bookingSource: 'floor', serviceDate: today, startsAt: Timestamp.now(), endsAt: null};

/** Organizations with their teams. All tables have the same names, T0 to T19, so that a mix-up between two organizations would show. */
export async function seedWorkplaces(from: number, people: number): Promise<Account[]> {
    const accounts = Array.from({length: people}, (_, i): Account => {
        const person = from + i;
        const venue = venueOf(Math.floor(person / TEAM));
        const id = `${venue.organizationId}-u${person % TEAM}`;

        return {id, email: `${id}@load.test`, password: PASSWORD, venue, tableId: venue.tables[person % TEAM]!};
    });
    const venues = [...new Map(accounts.map(({venue}) => [venue.organizationId, venue])).values()].filter((_, i) => i > 0 || from % TEAM === 0);
    const dates = {createdAt: Timestamp.now(), updatedAt: Timestamp.now()};
    const each = (count: number, toDocument: (venue: Workplace, index: number) => [string, DocumentData]) => writeAll(venues.length * count, (i) => {
        const [path, data] = toDocument(venues[Math.floor(i / count)]!, i % count);

        return [db.doc(path), {...data, ...dates}];
    }, db);

    await each(1, ({organizationId}) => [`organizations/${organizationId}`, {name: organizationId, slug: organizationId, status: 'active', ownerId: organizationId + '-u0',
        trialDays: 30, trialStartedAt: null, pausedAt: null, plan: 'enterprise', requestedPlan: null, planRequestedAt: null, requestedAt: null, createdBy: 'load'}]);
    await each(DEFAULT_ROLE_KINDS.length, ({organizationId}, i) => {
        const kind = DEFAULT_ROLE_KINDS[i]!;

        return [`roles/${defaultRoleDocId(organizationId, kind)}`, {organizationId, kind, name: DEFAULT_ROLE_KIND_LABELS[kind], description: '',
            ...DEFAULT_ROLE_MASK_BY_KIND[kind], createdBy: null, updatedBy: null}];
    });
    await each(1, ({organizationId, venueId, eventId}) => [`venues/${venueId}`, {organizationId, name: 'Venue', type: 'restaurant', address: '', ownerId: organizationId + '-u0',
        active: true, dayToDayBusiness: !eventId, timeZone: 'UTC', serviceHours: {}}]);
    await each(1, ({organizationId, venueId, floorId}) => [`floorMaps/${floorId}`, {organizationId, venueId, name: 'Dining Room', activeMap: true, canvasWidth: 1_000,
        canvasHeight: 700, gridStep: 20, backgroundColor: '#ffffff', createdBy: organizationId}]);
    await each(1, ({organizationId, venueId, floorId}) => [`events/${organizationId}-event`, {organizationId, venueId, floorMapSnapshotId: floorId, name: 'Night', description: '',
        status: 'confirmed', startDate: today + 'T20:00', endDate: today + 'T23:59', createdBy: organizationId}]);
    await each(TEAM + 4, ({venueId, floorId, tables}, i) => [`tables/${tables[i]}`, {venueId, floorMapId: floorId, label: 'T' + i, capacity: 8, shape: 'square',
        positionX: 100 * i, positionY: 100, width: 90, height: 90, rotation: 0, diameter: null}]);
    for (const isClub of [false, true]) {
        const some = venues.filter(({eventId}) => Boolean(eventId) === isClub);
        const count = isClub ? BOOKINGS.club : BOOKINGS.restaurant;

        await writeAll(some.length * count, (i) => {
            const venue = some[Math.floor(i / count)]!;

            return [db.doc(`reservations/${venue.organizationId}-r${i % count}`), {...dayOf(venue), guestId: 'guest', guestName: {firstName: 'Guest', lastName: 'Bench'},
                guestsCount: 2, tableId: null, status: 'waiting', reservedBy: venue.organizationId, createdBy: venue.organizationId, deposit: 0, depositCurrency: '',
                tag: null, notes: '', ...dates}];
        }, db);
    }
    await writeAll(accounts.length, (i) => {
        const {id, email, venue: {organizationId, venueId}} = accounts[i]!;

        return [db.doc('users/' + id), {uid: id, organizationId, firstName: 'Member', lastName: id, email, phoneNumber: null, role: 'hostess',
            roleId: defaultRoleDocId(organizationId, 'hostess'), venueIds: [venueId], isActive: true, createdBy: organizationId, updatedBy: null, ...dates}];
    }, db);
    for (let next = 0; next < accounts.length; next += 20) {
        await Promise.all(accounts.slice(next, next + 20).map(({id, email, password}) => getAuth(app).createUser({uid: id, email, password, emailVerified: true})));
    }

    return accounts;
}

/** What a wish waits for on the list of a colleague. */
interface Wish {
    isIt: (booking: ScheduleReservation) => boolean;
    seen: () => void;
}

const STEPS = ['create', 'assign a table', 'change the guests', 'check in', 'guests leave'] as const;
type Step = (typeof STEPS)[number];

/** Somebody at work with the lists open that the app keeps open, through the services of the app and its security rules. */
export class Person {
    readonly account: Account;
    readonly client: Client;
    bookings: ScheduleReservation[] = [];
    /** Everything the lists brought, first answers and changes together. This is what is paid for. */
    received = 0;
    listeners = 0;
    /** Bookings of somebody else's organization. There must never be one. */
    leaked = 0;
    lost: string[] = [];
    isBusy = false;
    readonly wishes = new Set<Wish>();
    private readonly stops: (() => void)[] = [];
    private round = 0;
    private step = 0;
    private bookingId = '';
    /** The last change got no answer in time. It may be stored all the same: a late answer is not a lost change. */
    private isUnsure = false;

    private constructor(account: Account, client: Client) {
        this.account = account;
        this.client = client;
    }

    static async logIn(account: Account): Promise<Person> {
        return new Person(account, await connect(account));
    }

    /** Resolves when the first answer of every list is there. */
    async open(withLists: boolean): Promise<void> {
        const {organizationId, venueId, floorId, eventId} = this.account.venue;

        await this.client.as(async () => {
            await Promise.all([getUser(this.account.id), getVenue(venueId)]);
            if (!withLists) return;
            await Promise.all([
                this.follow<ScheduleReservation>(eventId ? watchReservationsByEvent(eventId, organizationId) : watchServiceReservations(organizationId, venueId, today, today),
                    (bookings) => this.take(bookings)),
                this.follow(watchTablesByFloorMap(venueId, floorId)),
                this.follow(watchEventsByVenue(venueId, organizationId)),
                this.follow(watchOrganization(organizationId)),
            ]);
        });
        this.received += 2;
    }

    private take(bookings: ScheduleReservation[]): void {
        this.bookings = bookings;
        for (const booking of bookings) if (booking.organizationId !== this.account.venue.organizationId) this.leaked++;
        for (const wish of this.wishes) if (bookings.some(wish.isIt)) wish.seen();
    }

    private follow<T>(watch: Watch<T[]> | Watch<T | null>, onList: (items: T[]) => void = () => undefined): Promise<void> {
        return new Promise((resolve, reject) => {
            let known = new Set<unknown>();

            this.listeners++;
            this.stops.push((watch as Watch<T[] | T | null>)((value) => {
                const items = Array.isArray(value) ? value : value ? [value] : [];

                // Documents that did not change stay the same objects, see liveReads.ts.
                for (const item of items) if (!known.has(item)) this.received++;
                known = new Set(items);
                onList(items);
                resolve();
            }, (error) => {
                this.lost.push(error.message);
                reject(error);
            }));
        });
    }

    /** One change on the way of a guest from the first call to leaving. Everybody has a table of their own; one table for many is what contention.load.ts is about. */
    next(): {step: Step; isIt: Wish['isIt']; save: () => Promise<unknown>} {
        const {organizationId, venueId, eventId} = this.account.venue;
        const step = STEPS[this.step]!;
        const notes = this.key(this.round);
        const update = (changes: {tableId?: string; status?: 'confirmed' | 'checked_in' | 'completed'; guestsCount?: number}) =>
            eventId ? updateReservation(this.bookingId, changes) : updateServiceReservation(this.bookingId, changes);
        const expected = {status: 'waiting', ...[{}, {status: 'confirmed'}, {status: 'confirmed', guestsCount: 3}, {status: 'checked_in'}, {status: 'completed'}][this.step]};
        const common = {organizationId, venueId, guestId: 'guest', guestName: {firstName: 'Guest', lastName: 'Bench'}, tableId: null, status: 'waiting' as const, guestsCount: 2,
            createdBy: this.account.id, reservedBy: this.account.id, notes};
        // The guests come now and stay until the round is over, so that the table is free for the next ones.
        const save = {
            'create': async () => {
                this.bookingId = eventId
                    ? await createReservation({...common, eventId, date: today, time: '20:00'})
                    : await createServiceReservation({...common, serviceDate: today, startsAt: new Date().toISOString(), endsAt: new Date(Date.now() + HOUR).toISOString(), bookingSource: 'floor'});
            },
            'assign a table': () => update({tableId: this.account.tableId, status: 'confirmed'}),
            'change the guests': () => update({guestsCount: 3}),
            'check in': () => update({status: 'checked_in'}),
            'guests leave': () => update({status: 'completed'}),
        }[step];

        return {
            step,
            isIt: (booking) => booking.notes === notes && Object.entries(expected).every(([field, value]) => booking[field as 'status' | 'guestsCount'] === value),
            save: async () => {
                this.isUnsure = true;
                await this.client.as(save);
                this.isUnsure = false;
                this.step = (this.step + 1) % STEPS.length;
                if (!this.step) this.round++;
            },
        };
    }

    private key(round: number): string {
        return `${this.account.id} ${round}`;
    }

    /** What the database has to hold of the work of this person: which bookings, and in which state. `late` is the state after a change without an answer. */
    expected(): {notes: string; status: string; late?: string}[] {
        const states = ['', 'waiting', 'confirmed', 'confirmed', 'checked_in', 'completed'];
        const rounds = Array.from({length: this.round}, (_, round) => ({notes: this.key(round), status: 'completed'}));
        const status = states[this.step]!;

        return status ? [...rounds, {notes: this.key(this.round), status, ...(this.isUnsure && {late: states[this.step + 1]!})}] : rounds;
    }

    async close(): Promise<void> {
        for (const stop of this.stops) stop();
        await this.client.close();
    }
}

/** Past the app and its rules: what is stored for these organizations today. */
export async function storedBookings(venues: readonly Workplace[]): Promise<Map<string, DocumentData[]>> {
    const found = new Map<string, DocumentData[]>();

    for (let next = 0; next < venues.length; next += 10) {
        await Promise.all(venues.slice(next, next + 10).map(async ({organizationId}) => {
            found.set(organizationId, (await db.collection('reservations').where('organizationId', '==', organizationId).get()).docs.map((doc) => ({id: doc.id, ...doc.data()})));
        }));
    }

    return found;
}

/** A note on the first booking of every venue, while its team has no connection. */
export async function changeEveryVenue(venues: readonly Workplace[], notes: string): Promise<void> {
    await writeAll(venues.length, (i) => [db.doc(`reservations/${venues[i]!.organizationId}-r0`), {notes, updatedAt: Timestamp.now()}], db, {merge: true});
}

export const countBookings = (venues: readonly Workplace[]) => venues.reduce((sum, venue) => sum + bookingsOf(venue), 0);
