import {initializeApp, deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getFirestore, Timestamp} from 'firebase-admin/firestore';

// Refuse to run unless both services are explicitly local emulator endpoints.
const projectId = 'demo-tabletune';
const allowedHosts = new Set(['emulators', 'localhost', '127.0.0.1']);
function isLocalEndpoint(value, port) {
    const [host, actualPort, extra] = (value ?? '').split(':');
    return allowedHosts.has(host) && actualPort === String(port) && extra === undefined;
}
if (process.env.GCLOUD_PROJECT !== projectId ||
    !isLocalEndpoint(process.env.FIRESTORE_EMULATOR_HOST, 8080) ||
    !isLocalEndpoint(process.env.FIREBASE_AUTH_EMULATOR_HOST, 9099)) {
    throw new Error('Seed requires demo-tabletune and local Auth/Firestore emulators.');
}

const app = initializeApp({projectId});
const auth = getAuth(app);
const db = getFirestore(app);
const now = Timestamp.now();
const ownerId = 'demo-owner';
const organizationId = ownerId;
const venueId = 'demo-venue';
const floorMapId = 'demo-floor';
const date = new Date().toISOString().slice(0, 10);
const hours = Object.fromEntries(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    .map(day => [day, [{opens: '08:00', closes: '23:00'}]]));

try {
    try {
        await auth.getUser(ownerId);
    } catch (error) {
        if (error.code !== 'auth/user-not-found') throw error;
        await auth.createUser({uid: ownerId, email: 'owner@tabletune.test', password: 'DemoTableTune!123', emailVerified: true});
    }

    const documents = [
        ['organizations', organizationId, {name: 'Demo Restaurant Group', slug: 'demo-restaurant', type: 'restaurant', status: 'active', ownerId, createdBy: ownerId, createdAt: now, updatedAt: now, trialEndsAt: null}],
        ['users', ownerId, {uid: ownerId, organizationId, firstName: 'Demo', lastName: 'Owner', email: 'owner@tabletune.test', phoneNumber: null, role: 'venue_owner', venueIds: [venueId], isActive: true, createdBy: null, updatedBy: null, createdAt: now, updatedAt: now}],
        ['venues', venueId, {organizationId, name: 'Demo Restaurant', type: 'restaurant', address: '1 Demo Street', ownerId, active: true, dayToDayBusiness: true, timeZone: 'UTC', serviceHours: hours, createdAt: now, updatedAt: now}],
        ['floorMaps', floorMapId, {organizationId, venueId, name: 'Dining Room', activeMap: true, canvasWidth: 1000, canvasHeight: 700, gridStep: 20, backgroundColor: '#ffffff', createdBy: ownerId, createdAt: now, updatedAt: now}],
        ...[1, 2, 3, 4].map(n => ['tables', `demo-table-${n}`, {venueId, floorMapId, label: `T${n}`, capacity: n === 4 ? 6 : 4, shape: n % 2 ? 'round' : 'square', positionX: 100 + ((n - 1) % 2) * 260, positionY: 100 + Math.floor((n - 1) / 2) * 220, width: 100, height: 100, rotation: 0, createdAt: now, updatedAt: now}]),
        ['guestProfiles', 'demo-guest', {organizationId, firstName: 'Alex', lastName: 'Example', email: 'alex@example.test', phoneNumber: null, notes: '', tags: [], createdAt: now, updatedAt: now}],
        ['reservations', 'demo-scheduled', {organizationId, venueId, bookingType: 'service', bookingSource: 'schedule', eventId: null, serviceDate: date, startsAt: Timestamp.fromDate(new Date(`${date}T12:00:00.000Z`)), endsAt: Timestamp.fromDate(new Date(`${date}T13:00:00.000Z`)), guestId: 'demo-guest', tableId: null, status: 'waiting', guestsCount: 2, deposit: 0, depositCurrency: '', notes: 'Synthetic scheduled reservation', tag: null, reservedBy: ownerId, createdBy: ownerId, createdAt: now, updatedAt: now}],
    ];
    // Preserve local edits when the seed container is run again.
    for (const [collection, id, data] of documents) {
        const ref = db.collection(collection).doc(id);
        if (!(await ref.get()).exists) await ref.create(data);
    }
    console.log('Demo data ready. Sign in as owner@tabletune.test with DemoTableTune!123');
} finally {
    await db.terminate();
    await deleteApp(app);
}
