/**
 * Firestore Security Rules tests — Phase 2 resource-permission enforcement.
 *
 * Verifies write-side CRUD bitmasks in `.config/firebase/firestore.rules`:
 *
 *   • READ=1 | CREATE=2 | UPDATE=4 | DELETE=8. Rules have no bitwise
 *     operator, so each write checks `mask % (action * 2) >= action`.
 *   • All six resource write families keep their existing tenant/owner
 *     predicates; resource permission is an additional AND condition.
 *   • Read/list rules remain org-scoped and are never bit-gated.
 *   • super_admin and venue_owner bypasses remain intact; other actors resolve
 *     users/<uid>.roleId -> roles/<roleId>, require the role to belong to the
 *     caller's org, and deny missing or cross-org role documents.
 *   • Legacy ownerId-only floorMaps remain outside the new production gate.
 *
 * Run with:
 *   npm run test:rules          # requires Java >= 21 for the Firestore emulator
 *
 * Java-less hosts: run inside a Java-capable container (see
 * scripts/rules-tests/users-rules.test.mjs header for the docker invocation).
 */
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {collection, documentId, getDocs, query, where} from 'firebase/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_PATH = path.join(__dirname, '..', '..', '.config', 'firebase', 'firestore.rules');

const ORG_A = 'org-a';
const ORG_B = 'org-b';
const VENUE_A = 'venue-a';
const VENUE_B = 'venue-b';

// Resource-mask actors
const TABLES_ALL_UID = 'resource-tables-all';
const TABLES_NONE_UID = 'resource-tables-none';
const TABLES_READ_UID = 'resource-tables-read';
const FLOORS_ALL_UID = 'resource-floors-all';
const FLOORS_NONE_UID = 'resource-floors-none';
const EVENTS_DEFAULT_UID = 'resource-events-default';
const EVENTS_ALL_UID = 'resource-events-all';
const RESERVATIONS_DEFAULT_UID = 'resource-reservations-default';
const RESERVATIONS_ALL_UID = 'resource-reservations-all';
const VENUES_READ_UID = 'resource-venues-read';
const STAFF_DEFAULT_UID = 'resource-staff-default';
const STAFF_READ_UID = 'resource-staff-read';
const STAFF_DELETE_UID = 'resource-staff-delete';

// Bypass / malformed-assignment actors
const OWNER_UID = 'resource-owner';
const BOOTSTRAP_OWNER_UID = 'resource-bootstrap-owner';
const REGISTER_UID = 'resource-register';
const LEGACY_OWNER_UID = 'resource-legacy-owner';
const NO_ROLE_UID = 'resource-no-role';
const DANGLING_ROLE_UID = 'resource-dangling-role';
const CROSS_ORG_ROLE_UID = 'resource-cross-org-role';
const SUPER_ADMIN_UID = 'resource-super-admin';
// Actor in ORG_A whose roleId names a role document with NO organizationId key.
const ORGLESS_ROLE_UID = 'resource-orgless-role';
// Actor whose OWN user document has no organizationId key, pointing at a role
// document that has none either — the `null != null` pair.
const ORG_LESS_ACTOR_UID = 'resource-org-less-actor';

const ROLES = {
    tablesAll: `${ORG_A}:tables-all`,
    tablesNone: `${ORG_A}:tables-none`,
    tablesRead: `${ORG_A}:tables-read`,
    floorsAll: `${ORG_A}:floors-all`,
    floorsNone: `${ORG_A}:floors-none`,
    eventsDefault: `${ORG_A}:events-default`,
    eventsAll: `${ORG_A}:events-all`,
    reservationsDefault: `${ORG_A}:reservations-default`,
    reservationsAll: `${ORG_A}:reservations-all`,
    venuesRead: `${ORG_A}:venues-read`,
    staffDefault: `${ORG_A}:staff-default`,
    staffRead: `${ORG_A}:staff-read`,
    staffDelete: `${ORG_A}:staff-delete`,
    crossOrg: `${ORG_B}:all`,
    // Deliberately NOT built as `${ORG_A}:…` — the org-less role document is
    // addressed by a bare id so nothing about it implies an organization.
    orgLess: 'resource-role-without-org',
};

let testEnv;

function allow(operation, label) {
    return assertSucceeds(operation).then(
        () => console.log(`  ✔ ALLOWED  ${label}`),
        (e) => {
            console.error(`  ✘ DENIED/ERROR but expected ALLOWED — ${label}\n${e.toString()}`);
            process.exitCode = 1;
        },
    );
}

function deny(operation, label) {
    return assertFails(operation).then(
        () => console.log(`  ✔ DENIED   ${label}`),
        (e) => {
            console.error(`  ✘ ALLOWED but expected DENIED — ${label}\n${e.toString()}`);
            process.exitCode = 1;
        },
    );
}

function roleData(organizationId, permissions, overrides = {}) {
    return {
        name: 'Resource test role',
        description: 'Phase 2 resource-permission test role',
        permissions,
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'roles.manage': false,
        },
        organizationId,
        ...overrides,
    };
}

function userData(uid, role, organizationId, roleId) {
    return {
        uid,
        role,
        organizationId,
        venueIds: [VENUE_A],
        isActive: true,
        ...(roleId == null ? {} : {roleId}),
    };
}

/** Seed the business/user docs used by the broad all-six deny/bypass helpers. */
async function seedActorTargets(fs, prefix, ownerUid) {
    await fs.doc(`venues/${prefix}-venue-target`).set({
        ownerId: ownerUid,
        organizationId: ORG_A,
        name: `${prefix} venue target`,
    });
    await fs.doc(`tables/${prefix}-table-target`).set({
        venueId: VENUE_A,
        label: `${prefix} table target`,
    });
    await fs.doc(`events/${prefix}-event-target`).set({
        venueId: VENUE_A,
        organizationId: ORG_A,
        name: `${prefix} event target`,
    });
    await fs.doc(`floorMaps/${prefix}-floor-target`).set({
        venueId: VENUE_A,
        organizationId: ORG_A,
        name: `${prefix} floor target`,
    });
    await fs.doc(`reservations/${prefix}-reservation-target`).set({
        venueId: VENUE_A,
        organizationId: ORG_A,
        eventId: `${prefix}-event`,
        guestId: `${prefix}-guest`,
    });
    await fs.doc(`users/${prefix}-user-target`).set({
        uid: `${prefix}-user-target`,
        role: 'staff',
        organizationId: ORG_A,
        roleId: ROLES.staffDefault,
        venueIds: [VENUE_A],
        isActive: true,
    });
}

/**
 * Exercise create/update/delete for the six can()-gated production resources.
 * Tenant/owner fixtures are valid, so a denial isolates the permission mask.
 */
async function expectAllProductionWrites(context, prefix, expectation, label) {
    const fs = context.firestore();

    await expectation(
        fs.doc(`tables/${prefix}-table-created`).set({venueId: VENUE_A, label: 'created'}),
        `${label}: tables create`,
    );
    await expectation(
        fs.doc(`tables/${prefix}-table-target`).update({label: 'updated'}),
        `${label}: tables update`,
    );
    await expectation(
        fs.doc(`tables/${prefix}-table-target`).delete(),
        `${label}: tables delete`,
    );

    await expectation(
        fs.doc(`venues/${prefix}-venue-created`).set({
            // `ownerUidForPrefix` IS the actor's own uid — the context's
            // authenticated uid. There is no `context.auth.uid` to read:
            // in @firebase/rules-unit-testing `context.auth` is a FUNCTION
            // (`context.auth(uid, claims)`), so a `context.auth?.uid` read is
            // always `undefined` and the `??` fallback always won. Kept the
            // explicit helper instead of `context.auth()` so the fixture stays
            // a plain value the rules can compare.
            ownerId: ownerUidForPrefix(prefix),
            organizationId: ORG_A,
            name: 'created',
        }),
        `${label}: venues create`,
    );
    await expectation(
        fs.doc(`venues/${prefix}-venue-target`).update({name: 'updated'}),
        `${label}: venues update`,
    );
    await expectation(
        fs.doc(`venues/${prefix}-venue-target`).delete(),
        `${label}: venues delete`,
    );

    await expectation(
        fs.doc(`events/${prefix}-event-created`).set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'created',
        }),
        `${label}: events create`,
    );
    await expectation(
        fs.doc(`events/${prefix}-event-target`).update({name: 'updated'}),
        `${label}: events update`,
    );
    await expectation(
        fs.doc(`events/${prefix}-event-target`).delete(),
        `${label}: events delete`,
    );

    await expectation(
        fs.doc(`floorMaps/${prefix}-floor-created`).set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'created',
        }),
        `${label}: floors create`,
    );
    await expectation(
        fs.doc(`floorMaps/${prefix}-floor-target`).update({name: 'updated'}),
        `${label}: floors update`,
    );
    await expectation(
        fs.doc(`floorMaps/${prefix}-floor-target`).delete(),
        `${label}: floors delete`,
    );

    await expectation(
        fs.doc(`reservations/${prefix}-reservation-created`).set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            eventId: `${prefix}-event`,
            guestId: `${prefix}-guest`,
        }),
        `${label}: reservations create`,
    );
    await expectation(
        fs.doc(`reservations/${prefix}-reservation-target`).update({notes: 'updated'}),
        `${label}: reservations update`,
    );
    await expectation(
        fs.doc(`reservations/${prefix}-reservation-target`).delete(),
        `${label}: reservations delete`,
    );

    await expectation(
        fs.doc(`users/${prefix}-user-created`).set({
            uid: `${prefix}-user-created`,
            role: 'staff',
            organizationId: ORG_A,
            roleId: ROLES.staffDefault,
            venueIds: [VENUE_A],
        }),
        `${label}: staff create`,
    );
    await expectation(
        fs.doc(`users/${prefix}-user-target`).update({firstName: 'Updated'}),
        `${label}: staff update`,
    );
    await expectation(
        fs.doc(`users/${prefix}-user-target`).delete(),
        `${label}: staff delete`,
    );
}

function ownerUidForPrefix(prefix) {
    if (prefix === NO_ROLE_UID) return NO_ROLE_UID;
    if (prefix === DANGLING_ROLE_UID) return DANGLING_ROLE_UID;
    if (prefix === CROSS_ORG_ROLE_UID) return CROSS_ORG_ROLE_UID;
    if (prefix === SUPER_ADMIN_UID) return SUPER_ADMIN_UID;
    if (prefix === ORGLESS_ROLE_UID) return ORGLESS_ROLE_UID;
    if (prefix === ORG_LESS_ACTOR_UID) return ORG_LESS_ACTOR_UID;
    throw new Error(`Unknown target prefix: ${prefix}`);
}

async function main() {
    const rules = await readFile(RULES_PATH, 'utf8');

    testEnv = await initializeTestEnvironment({
        projectId: 'demo-tabletune',
        firestore: {
            host: '127.0.0.1',
            port: 8080,
            rules,
        },
    });

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const fs = ctx.firestore();

        await fs.doc(`venues/${VENUE_A}`).set({
            ownerId: OWNER_UID,
            organizationId: ORG_A,
            name: 'Org A venue',
        });
        await fs.doc(`venues/${VENUE_B}`).set({
            ownerId: 'resource-owner-b',
            organizationId: ORG_B,
            name: 'Org B venue',
        });

        await fs.doc(`users/${TABLES_ALL_UID}`).set(
            userData(TABLES_ALL_UID, 'staff', ORG_A, ROLES.tablesAll),
        );
        await fs.doc(`users/${TABLES_NONE_UID}`).set(
            userData(TABLES_NONE_UID, 'staff', ORG_A, ROLES.tablesNone),
        );
        await fs.doc(`users/${TABLES_READ_UID}`).set(
            userData(TABLES_READ_UID, 'staff', ORG_A, ROLES.tablesRead),
        );
        await fs.doc(`users/${FLOORS_ALL_UID}`).set(
            userData(FLOORS_ALL_UID, 'staff', ORG_A, ROLES.floorsAll),
        );
        await fs.doc(`users/${FLOORS_NONE_UID}`).set(
            userData(FLOORS_NONE_UID, 'staff', ORG_A, ROLES.floorsNone),
        );
        await fs.doc(`users/${EVENTS_DEFAULT_UID}`).set(
            userData(EVENTS_DEFAULT_UID, 'manager', ORG_A, ROLES.eventsDefault),
        );
        await fs.doc(`users/${EVENTS_ALL_UID}`).set(
            userData(EVENTS_ALL_UID, 'manager', ORG_A, ROLES.eventsAll),
        );
        await fs.doc(`users/${RESERVATIONS_DEFAULT_UID}`).set(
            userData(RESERVATIONS_DEFAULT_UID, 'hostess', ORG_A, ROLES.reservationsDefault),
        );
        await fs.doc(`users/${RESERVATIONS_ALL_UID}`).set(
            userData(RESERVATIONS_ALL_UID, 'hostess', ORG_A, ROLES.reservationsAll),
        );
        await fs.doc(`users/${VENUES_READ_UID}`).set(
            userData(VENUES_READ_UID, 'manager', ORG_A, ROLES.venuesRead),
        );
        await fs.doc(`users/${STAFF_DEFAULT_UID}`).set(
            userData(STAFF_DEFAULT_UID, 'manager', ORG_A, ROLES.staffDefault),
        );
        await fs.doc(`users/${STAFF_READ_UID}`).set(
            userData(STAFF_READ_UID, 'manager', ORG_A, ROLES.staffRead),
        );
        await fs.doc(`users/${STAFF_DELETE_UID}`).set(
            userData(STAFF_DELETE_UID, 'manager', ORG_A, ROLES.staffDelete),
        );
        await fs.doc(`users/${OWNER_UID}`).set(userData(OWNER_UID, 'venue_owner', ORG_A));
        await fs.doc(`users/${LEGACY_OWNER_UID}`).set(
            userData(LEGACY_OWNER_UID, 'manager', ORG_A),
        );
        await fs.doc(`users/${NO_ROLE_UID}`).set(userData(NO_ROLE_UID, 'manager', ORG_A));
        await fs.doc(`users/${DANGLING_ROLE_UID}`).set(
            userData(DANGLING_ROLE_UID, 'manager', ORG_A, `${ORG_A}:missing`),
        );
        await fs.doc(`users/${CROSS_ORG_ROLE_UID}`).set(
            userData(CROSS_ORG_ROLE_UID, 'manager', ORG_A, ROLES.crossOrg),
        );
        await fs.doc(`users/${SUPER_ADMIN_UID}`).set(
            userData(SUPER_ADMIN_UID, 'super_admin', ORG_A),
        );
        // Both org-less fixtures are written WITHOUT `userData()` because that
        // helper always emits an `organizationId` key, and the absence of that
        // key is precisely what the `null != null` hole keys off.
        await fs.doc(`users/${ORGLESS_ROLE_UID}`).set({
            uid: ORGLESS_ROLE_UID,
            role: 'manager',
            organizationId: ORG_A,
            roleId: ROLES.orgLess,
            venueIds: [VENUE_A],
            isActive: true,
        });
        await fs.doc(`users/${ORG_LESS_ACTOR_UID}`).set({
            // NOTE: no `organizationId` key.
            uid: ORG_LESS_ACTOR_UID,
            role: 'manager',
            roleId: ROLES.orgLess,
            venueIds: [VENUE_A],
            isActive: true,
        });

        await fs.doc(`roles/${ROLES.tablesAll}`).set(
            roleData(ORG_A, {tables: 15}, {name: 'Tables all'}),
        );
        await fs.doc(`roles/${ROLES.tablesNone}`).set(
            roleData(ORG_A, {tables: 0}, {name: 'Tables none'}),
        );
        await fs.doc(`roles/${ROLES.tablesRead}`).set(
            roleData(ORG_A, {tables: 1}, {name: 'Tables read'}),
        );
        await fs.doc(`roles/${ROLES.floorsAll}`).set(
            roleData(ORG_A, {floors: 15}, {name: 'Floors all'}),
        );
        await fs.doc(`roles/${ROLES.floorsNone}`).set(
            roleData(ORG_A, {floors: 0}, {name: 'Floors none'}),
        );
        await fs.doc(`roles/${ROLES.eventsDefault}`).set(
            roleData(ORG_A, {events: 7}, {name: 'Events default'}),
        );
        await fs.doc(`roles/${ROLES.eventsAll}`).set(
            roleData(ORG_A, {events: 15}, {name: 'Events all'}),
        );
        await fs.doc(`roles/${ROLES.reservationsDefault}`).set(
            roleData(ORG_A, {reservations: 7}, {name: 'Reservations default'}),
        );
        await fs.doc(`roles/${ROLES.reservationsAll}`).set(
            roleData(ORG_A, {reservations: 15}, {name: 'Reservations all'}),
        );
        await fs.doc(`roles/${ROLES.venuesRead}`).set(
            roleData(ORG_A, {venues: 1}, {name: 'Venues read'}),
        );
        await fs.doc(`roles/${ROLES.staffDefault}`).set(
            roleData(ORG_A, {staff: 7}, {name: 'Staff default'}),
        );
        await fs.doc(`roles/${ROLES.staffRead}`).set(
            roleData(ORG_A, {staff: 1}, {name: 'Staff read'}),
        );
        await fs.doc(`roles/${ROLES.staffDelete}`).set(
            roleData(ORG_A, {staff: 15}, {name: 'Staff all'}),
        );
        await fs.doc(`roles/${ROLES.crossOrg}`).set(
            roleData(ORG_B, {
                venues: 15,
                floors: 15,
                tables: 15,
                events: 15,
                reservations: 15,
                staff: 15,
            }, {name: 'Cross-org all'}),
        );
        // The org-less role document: FULL masks on every can()-gated resource,
        // so any write it lands is caused by the org-comparison hole and not by
        // a narrow mask. Also written literally (not via `roleData()`, which
        // always stamps `organizationId`) because the missing key is the point.
        await fs.doc(`roles/${ROLES.orgLess}`).set({
            name: 'Org-less all',
            description: 'Phase 2 org-less role fixture: full masks, no organizationId key',
            permissions: {
                venues: 15,
                floors: 15,
                tables: 15,
                events: 15,
                reservations: 15,
                staff: 15,
            },
            capabilities: {
                'dashboard.view': true,
                'activityLogs.view': true,
                'roles.manage': false,
            },
        });

        // tables read/get-list fixtures and write targets.
        await fs.doc('tables/resource-tables-all-target').set({
            venueId: VENUE_A,
            label: 'tables all target',
        });
        await fs.doc('tables/resource-tables-none-target').set({
            venueId: VENUE_A,
            label: 'tables none target',
        });
        await fs.doc('tables/resource-tables-read-target').set({
            venueId: VENUE_A,
            label: 'tables read target',
        });

        // Production floorMap targets.
        await fs.doc('floorMaps/resource-floors-all-target').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'floors all target',
        });
        await fs.doc('floorMaps/resource-floors-none-target').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'floors none target',
        });

        // Event delete targets: 7 denies delete, 15 allows it.
        await fs.doc('events/resource-events-default-delete').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'events default delete',
        });
        await fs.doc('events/resource-events-all-delete').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'events all delete',
        });

        // Reservation delete targets: 7 denies delete, 15 allows it.
        await fs.doc('reservations/resource-reservations-default-delete').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            eventId: 'event-default',
            guestId: 'guest-default',
        });
        await fs.doc('reservations/resource-reservations-all-delete').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            eventId: 'event-all',
            guestId: 'guest-all',
        });

        // User-management targets.
        await fs.doc('users/resource-user-default-target').set({
            uid: 'resource-user-default-target',
            role: 'hostess',
            organizationId: ORG_A,
            roleId: ROLES.staffDefault,
            venueIds: [VENUE_A],
        });
        await fs.doc('users/resource-user-read-target').set({
            uid: 'resource-user-read-target',
            role: 'hostess',
            organizationId: ORG_A,
            roleId: ROLES.staffRead,
            venueIds: [VENUE_A],
        });
        await fs.doc('users/resource-user-delete-7').set({
            uid: 'resource-user-delete-7',
            role: 'staff',
            organizationId: ORG_A,
            venueIds: [VENUE_A],
        });
        await fs.doc('users/resource-user-delete-15').set({
            uid: 'resource-user-delete-15',
            role: 'staff',
            organizationId: ORG_A,
            venueIds: [VENUE_A],
        });
        await fs.doc('users/resource-user-promote-target').set({
            uid: 'resource-user-promote-target',
            role: 'staff',
            organizationId: ORG_A,
            venueIds: [VENUE_A],
        });
        await fs.doc('users/resource-user-roleid-target').set({
            uid: 'resource-user-roleid-target',
            role: 'staff',
            organizationId: ORG_A,
            venueIds: [VENUE_A],
        });

        // Venue owner/manager update-delete targets.
        await fs.doc('venues/resource-owner-venue-target').set({
            ownerId: OWNER_UID,
            organizationId: ORG_A,
            name: 'owner venue target',
        });
        await fs.doc('venues/resource-venues-read-target').set({
            ownerId: VENUES_READ_UID,
            organizationId: ORG_A,
            name: 'manager venue target',
        });

        // Legacy floorMap fixture: no organizationId key, no role document.
        await fs.doc('floorMaps/resource-legacy-floor-target').set({
            ownerId: LEGACY_OWNER_UID,
            venueId: VENUE_A,
            name: 'legacy floor target',
        });

        for (const prefix of [
            NO_ROLE_UID,
            DANGLING_ROLE_UID,
            CROSS_ORG_ROLE_UID,
            SUPER_ADMIN_UID,
            ORGLESS_ROLE_UID,
            ORG_LESS_ACTOR_UID,
        ]) {
            await seedActorTargets(fs, prefix, ownerUidForPrefix(prefix));
        }
    });

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n1 — tables: CRUD mask is write-only; READ never gates get/list');
    // ────────────────────────────────────────────────────────────────────────
    const tablesAll = testEnv.authenticatedContext(TABLES_ALL_UID);
    const tablesNone = testEnv.authenticatedContext(TABLES_NONE_UID);
    const tablesRead = testEnv.authenticatedContext(TABLES_READ_UID);

    await allow(
        tablesAll.firestore().doc('tables/tables-all-created').set({
            venueId: VENUE_A,
            label: 'created',
        }),
        'tables:15 creates a table in an own-org venue',
    );
    await allow(
        tablesAll.firestore().doc('tables/resource-tables-all-target').update({label: 'updated'}),
        'tables:15 updates a table in an own-org venue',
    );
    await allow(
        tablesAll.firestore().doc('tables/resource-tables-all-target').delete(),
        'tables:15 deletes a table in an own-org venue',
    );
    await deny(
        tablesNone.firestore().doc('tables/tables-none-created').set({
            venueId: VENUE_A,
            label: 'denied',
        }),
        'tables:0 denies create',
    );
    await deny(
        tablesNone.firestore().doc('tables/resource-tables-none-target').update({label: 'denied'}),
        'tables:0 denies update',
    );
    await deny(
        tablesNone.firestore().doc('tables/resource-tables-none-target').delete(),
        'tables:0 denies delete',
    );
    await deny(
        tablesRead.firestore().doc('tables/tables-read-denied').set({
            venueId: VENUE_A,
            label: 'denied',
        }),
        'tables:READ denies create',
    );
    await deny(
        tablesRead.firestore().doc('tables/resource-tables-read-target').update({label: 'denied'}),
        'tables:READ denies update',
    );
    await deny(
        tablesRead.firestore().doc('tables/resource-tables-read-target').delete(),
        'tables:READ denies delete',
    );
    await allow(
        tablesRead.firestore().doc('tables/resource-tables-read-target').get(),
        'tables:READ still allows get',
    );
    await allow(
        getDocs(query(
            collection(tablesRead.firestore(), 'tables'),
            where('venueId', '==', VENUE_A),
        )),
        'tables:READ still allows the app venue-scoped list query',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n2 — floors: production maps use the mask; legacy ownerId maps do not');
    // ────────────────────────────────────────────────────────────────────────
    const floorsAll = testEnv.authenticatedContext(FLOORS_ALL_UID);
    const floorsNone = testEnv.authenticatedContext(FLOORS_NONE_UID);
    const legacyOwner = testEnv.authenticatedContext(LEGACY_OWNER_UID);

    await allow(
        floorsAll.firestore().doc('floorMaps/resource-floors-all-created').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'created',
        }),
        'floors:15 creates a production organizationId-bearing map',
    );
    await allow(
        floorsAll.firestore().doc('floorMaps/resource-floors-all-target').update({name: 'updated'}),
        'floors:15 updates a production organizationId-bearing map',
    );
    await allow(
        floorsAll.firestore().doc('floorMaps/resource-floors-all-target').delete(),
        'floors:15 deletes a production organizationId-bearing map',
    );
    await deny(
        floorsNone.firestore().doc('floorMaps/resource-floors-none-created').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'denied',
        }),
        'floors:0 denies production-map create',
    );
    await deny(
        floorsNone.firestore().doc('floorMaps/resource-floors-none-target').update({name: 'denied'}),
        'floors:0 denies production-map update',
    );
    await deny(
        floorsNone.firestore().doc('floorMaps/resource-floors-none-target').delete(),
        'floors:0 denies production-map delete',
    );
    await allow(
        legacyOwner.firestore().doc('floorMaps/resource-legacy-floor-created').set({
            ownerId: LEGACY_OWNER_UID,
            venueId: VENUE_A,
            name: 'legacy created',
        }),
        'legacy ownerId-only map create remains allowed without a role doc',
    );
    await allow(
        legacyOwner.firestore().doc('floorMaps/resource-legacy-floor-target').update({name: 'legacy updated'}),
        'legacy ownerId-only map update remains allowed without a role doc',
    );
    await allow(
        legacyOwner.firestore().doc('floorMaps/resource-legacy-floor-target').delete(),
        'legacy ownerId-only map delete remains allowed without a role doc',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n3 — events: manager default 7 creates/updates; 15 adds delete');
    // ────────────────────────────────────────────────────────────────────────
    const eventsDefault = testEnv.authenticatedContext(EVENTS_DEFAULT_UID);
    const eventsAll = testEnv.authenticatedContext(EVENTS_ALL_UID);
    await allow(
        eventsDefault.firestore().doc('events/events-default-created').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            name: 'created',
        }),
        'events:7 creates an own-org event',
    );
    await allow(
        eventsDefault.firestore().doc('events/resource-events-default-delete').update({name: 'updated'}),
        'events:7 updates an own-org event',
    );
    await deny(
        eventsDefault.firestore().doc('events/resource-events-default-delete').delete(),
        'events:7 denies delete',
    );
    await allow(
        eventsAll.firestore().doc('events/resource-events-all-delete').delete(),
        'events:15 deletes an own-org event',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n4 — reservations: 7 creates/updates; 15 adds delete; tenant scope remains');
    // ────────────────────────────────────────────────────────────────────────
    const reservationsDefault = testEnv.authenticatedContext(RESERVATIONS_DEFAULT_UID);
    const reservationsAll = testEnv.authenticatedContext(RESERVATIONS_ALL_UID);
    await allow(
        reservationsDefault.firestore().doc('reservations/reservations-default-created').set({
            venueId: VENUE_A,
            organizationId: ORG_A,
            eventId: 'event-default',
            guestId: 'guest-default',
        }),
        'reservations:7 creates an own-org reservation',
    );
    await allow(
        reservationsDefault.firestore().doc('reservations/resource-reservations-default-delete').update({notes: 'updated'}),
        'reservations:7 updates an own-org reservation',
    );
    await deny(
        reservationsDefault.firestore().doc('reservations/resource-reservations-default-delete').delete(),
        'reservations:7 denies delete',
    );
    await allow(
        reservationsAll.firestore().doc('reservations/resource-reservations-all-delete').delete(),
        'reservations:15 deletes an own-org reservation',
    );
    await deny(
        reservationsDefault.firestore().doc('reservations/resource-cross-org-update').set({
            venueId: VENUE_B,
            organizationId: ORG_B,
            eventId: 'event-b',
            guestId: 'guest-b',
        }),
        'reservations:7 cross-org create remains denied',
    );
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        await ctx.firestore().doc('reservations/resource-cross-org-update').set({
            venueId: VENUE_B,
            organizationId: ORG_B,
            eventId: 'event-b',
            guestId: 'guest-b',
        });
    });
    await deny(
        reservationsDefault.firestore().doc('reservations/resource-cross-org-update').update({notes: 'denied'}),
        'reservations:7 cross-org update remains denied by org scope',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n5 — venues: owner checks remain; mask and bootstrap exception');
    // ────────────────────────────────────────────────────────────────────────
    const venuesRead = testEnv.authenticatedContext(VENUES_READ_UID);
    const owner = testEnv.authenticatedContext(OWNER_UID);
    const bootstrapOwner = testEnv.authenticatedContext(BOOTSTRAP_OWNER_UID);

    await deny(
        venuesRead.firestore().doc('venues/resource-venues-read-created').set({
            ownerId: VENUES_READ_UID,
            organizationId: ORG_A,
            name: 'denied',
        }),
        'venues:READ denies manager create despite ownerId',
    );
    await deny(
        venuesRead.firestore().doc('venues/resource-venues-read-target').update({name: 'denied'}),
        'venues:READ denies manager update despite ownership',
    );
    await deny(
        venuesRead.firestore().doc('venues/resource-venues-read-target').delete(),
        'venues:READ denies manager delete despite ownership',
    );
    await allow(
        owner.firestore().doc('venues/resource-owner-venue-created').set({
            ownerId: OWNER_UID,
            organizationId: ORG_A,
            name: 'created',
        }),
        'venue_owner with no role doc creates in own org',
    );
    await allow(
        owner.firestore().doc('venues/resource-owner-venue-target').update({name: 'updated'}),
        'venue_owner with no role doc updates in own org',
    );
    await allow(
        owner.firestore().doc('venues/resource-owner-venue-target').delete(),
        'venue_owner with no role doc deletes in own org',
    );
    await allow(
        bootstrapOwner.firestore().doc('venues/resource-bootstrap-venue').set({
            ownerId: BOOTSTRAP_OWNER_UID,
            organizationId: BOOTSTRAP_OWNER_UID,
            name: 'bootstrap venue',
        }),
        'owner-bootstrap create still succeeds before any user/role doc exists',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n6 — users/staff: staff mask, pivot constraints, and legacy self flows');
    // ────────────────────────────────────────────────────────────────────────
    const staffDefault = testEnv.authenticatedContext(STAFF_DEFAULT_UID);
    const staffRead = testEnv.authenticatedContext(STAFF_READ_UID);
    const staffDelete = testEnv.authenticatedContext(STAFF_DELETE_UID);
    const register = testEnv.authenticatedContext(REGISTER_UID);
    const userBootstrapOwner = testEnv.authenticatedContext(BOOTSTRAP_OWNER_UID);
    const selfUpdater = testEnv.authenticatedContext(TABLES_READ_UID);

    await allow(
        staffDefault.firestore().doc('users/resource-user-default-created').set({
            uid: 'resource-user-default-created',
            role: 'hostess',
            organizationId: ORG_A,
            roleId: ROLES.staffDefault,
            venueIds: [VENUE_A],
        }),
        'staff:7 org-admin creates a staff user',
    );
    await allow(
        staffDefault.firestore().doc('users/resource-user-default-target').update({firstName: 'Updated'}),
        'staff:7 org-admin updates a staff user',
    );
    await deny(
        staffRead.firestore().doc('users/resource-user-read-created').set({
            uid: 'resource-user-read-created',
            role: 'hostess',
            organizationId: ORG_A,
            roleId: ROLES.staffRead,
            venueIds: [VENUE_A],
        }),
        'staff:READ org-admin create denied',
    );
    await deny(
        staffRead.firestore().doc('users/resource-user-read-target').update({firstName: 'Denied'}),
        'staff:READ org-admin update denied',
    );
    await deny(
        staffDefault.firestore().doc('users/resource-user-promote-target').update({role: 'super_admin'}),
        'org-admin update still cannot mint super_admin',
    );
    await deny(
        staffDefault.firestore().doc('users/resource-user-roleid-target').update({roleId: ROLES.crossOrg}),
        'roleIdIsOrgOwned still rejects a cross-org roleId',
    );
    await deny(
        staffDefault.firestore().doc('users/resource-user-roleid-target').update({roleId: `${ORG_A}:missing`}),
        'roleIdIsOrgOwned still rejects a dangling roleId',
    );
    await allow(
        staffDefault.firestore().doc('users/resource-user-roleid-target').update({roleId: ROLES.staffDefault}),
        'roleIdIsOrgOwned still accepts an own-org roleId',
    );
    await deny(
        staffDefault.firestore().doc('users/resource-user-created').update({role: 'super_admin'}),
        'org-admin create/update role enum still excludes super_admin',
    );
    await deny(
        staffDefault.firestore().doc('users/resource-user-delete-7').delete(),
        'staff:7 denies staff-user delete',
    );
    await allow(
        staffDelete.firestore().doc('users/resource-user-delete-15').delete(),
        'staff:15 allows staff-user delete',
    );
    await allow(
        register.firestore().doc(`users/${REGISTER_UID}`).set({
            uid: REGISTER_UID,
            email: 'register@example.com',
        }),
        'plain self-register remains allowed without pivot fields',
    );
    await allow(
        userBootstrapOwner.firestore().doc(`users/${BOOTSTRAP_OWNER_UID}`).set({
            uid: BOOTSTRAP_OWNER_UID,
            role: 'venue_owner',
            organizationId: BOOTSTRAP_OWNER_UID,
            venueIds: [],
        }),
        'self owner-bootstrap user create remains allowed without a role doc',
    );
    await allow(
        selfUpdater.firestore().doc(`users/${TABLES_READ_UID}`).update({firstName: 'Self'}),
        'self profile update remains allowed without staff permission',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n7 — role resolution: absent, dangling, cross-org, and super_admin bypass');
    // ────────────────────────────────────────────────────────────────────────
    const noRole = testEnv.authenticatedContext(NO_ROLE_UID);
    const danglingRole = testEnv.authenticatedContext(DANGLING_ROLE_UID);
    const crossOrgRole = testEnv.authenticatedContext(CROSS_ORG_ROLE_UID);
    const superAdmin = testEnv.authenticatedContext(SUPER_ADMIN_UID);
    const orglessRole = testEnv.authenticatedContext(ORGLESS_ROLE_UID);
    const orgLessActor = testEnv.authenticatedContext(ORG_LESS_ACTOR_UID);

    await expectAllProductionWrites(
        noRole,
        NO_ROLE_UID,
        deny,
        'actor with no roleId',
    );
    await expectAllProductionWrites(
        danglingRole,
        DANGLING_ROLE_UID,
        deny,
        'actor with dangling roleId',
    );
    await expectAllProductionWrites(
        crossOrgRole,
        CROSS_ORG_ROLE_UID,
        deny,
        'actor with cross-org roleId',
    );
    await expectAllProductionWrites(
        superAdmin,
        SUPER_ADMIN_UID,
        allow,
        'super_admin with no roleId',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n8 — an org-less role document / org-less caller resolve mask 0');
    // ────────────────────────────────────────────────────────────────────────
    // REGRESSION for the `null != null` hole in `roleMask`.
    //
    // `roleMask` compared `role.organizationId != getUserOrgId()` and fell
    // through to the mask when that inequality was FALSE. For a role document
    // with NO `organizationId` key paired with a caller IN org A the comparison
    // is `null != 'org-a'` → true → 0, so the common case was already safe. The
    // UNSAFE pair is the mirror image:
    //   • a caller whose OWN user doc has no `organizationId` key, so
    //     `getUserOrgId()` → null, and
    //   • a role doc that has no `organizationId` key either
    // `roleOrg != userOrg` is then `null != null` → FALSE → the mask is returned
    // → a full 15 mask for an identity that belongs to no organization.
    //
    // `roleMask` now short-circuits on `getUserOrgId() == null`, so both
    // org-less shapes below resolve 0. Both use a role doc with FULL masks, so
    // any grant could only come from the hole, never from a narrow permission.
    await expectAllProductionWrites(
        orglessRole,
        ORGLESS_ROLE_UID,
        deny,
        'actor whose role doc has no organizationId',
    );
    await expectAllProductionWrites(
        orgLessActor,
        ORG_LESS_ACTOR_UID,
        deny,
        'actor whose own user doc has no organizationId',
    );

    // The exact pre-fix leak, named on its own. The `users` create branch ANDs
    // `request.resource.data.organizationId == getUserOrgId()`, which is
    // `null == null` → true for a create that explicitly writes
    // `organizationId: null`. `can('staff', 2)` was therefore the ONLY guard
    // between an org-less caller and a minted staff doc. Post-fix it is 0.
    await deny(
        orgLessActor.firestore().doc(`users/${ORG_LESS_ACTOR_UID}-user-created`).set({
            uid: `${ORG_LESS_ACTOR_UID}-user-created`,
            role: 'hostess',
            organizationId: null,
            venueIds: [],
        }),
        'org-less caller denied staff create (the null == null leak)',
    );

    // Control: the same create shape IS allowed for an org-scoped caller with a
    // role doc that carries a matching organizationId, so the deny above comes
    // from the org-less guard and not from a structurally impossible request.
    await allow(
        testEnv.authenticatedContext(STAFF_DELETE_UID).firestore()
            .doc('users/resource-org-control-created')
            .set({
                uid: 'resource-org-control-created',
                role: 'hostess',
                organizationId: ORG_A,
                roleId: ROLES.staffDelete,
                venueIds: [],
            }),
        'control: org-scoped caller with a matching org role doc still creates staff',
    );

    console.log('\n9 — records stay in their organization and venue; guests are listed by id');
    const superFs = testEnv.authenticatedContext(SUPER_ADMIN_UID).firestore();
    const mover = testEnv.authenticatedContext('resource-mover').firestore();
    const guestIds = ['resource-guest-a', 'resource-guest-b'];

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const fs = ctx.firestore();

        await fs.doc('users/resource-mover').set(userData('resource-mover', 'venue_owner', ORG_A));
        await fs.doc('venues/resource-second-venue').set({ownerId: 'resource-mover', organizationId: ORG_A, name: 'Second'});
        await fs.doc('guestProfiles/resource-guest-a').set({organizationId: ORG_A, firstName: 'Ada'});
        await fs.doc('guestProfiles/resource-guest-other').set({organizationId: ORG_B, firstName: 'Cy'});
        await fs.doc('guestProfiles/resource-guest-b').set({organizationId: ORG_A, firstName: 'Bo'});
        await fs.doc('events/resource-move').set({organizationId: ORG_A, venueId: VENUE_A, name: 'Event'});
        await fs.doc('floorMaps/resource-move').set({organizationId: ORG_A, venueId: VENUE_A, name: 'Floor'});
        await fs.doc('floorMaps/resource-legacy-move').set({ownerId: 'resource-mover', name: 'Old floor'});
        await fs.doc('tables/resource-move').set({venueId: VENUE_A, label: 'T1'});
    });
    for (const [path, change] of [['events/resource-move', {name: 'New'}], ['floorMaps/resource-move', {name: 'New'}],
        ['tables/resource-move', {label: 'T2'}], ['guestProfiles/resource-guest-a', {firstName: 'Bea'}], ['floorMaps/resource-legacy-move', {name: 'New'}]]) {
        await allow(mover.doc(path).update(change), `${path} can be changed`);
        await deny(mover.doc(path).update({organizationId: ORG_B}), `${path} cannot move to another organization`);
    }
    await deny(mover.doc('floorMaps/resource-legacy-move').update({organizationId: ORG_A}), 'an old floor cannot join an organization, which would skip the floors permission');
    for (const path of ['events/resource-move', 'floorMaps/resource-move', 'tables/resource-move']) {
        await deny(mover.doc(path).update({venueId: 'resource-second-venue'}), `${path} cannot move to another venue`);
        await deny(mover.doc(path).update({venueId: VENUE_B}), `${path} cannot move to a venue of others`);
    }
    await allow(superFs.doc('events/resource-move').update({name: 'Super'}), 'super_admin is not affected');

    const guestsById = (organizationId, ids) => getDocs(query(collection(mover, 'guestProfiles'),
        where('organizationId', '==', organizationId), where(documentId(), 'in', ids)));
    await allow(guestsById(ORG_A, guestIds), 'the guests of the shown bookings are read by their ids');
    await deny(guestsById(ORG_B, ['resource-guest-other']), 'but not those of another organization');
    await allow(mover.doc('guestProfiles/resource-guest-missing').get(), 'a deleted guest reads as missing');

    console.log(`\n✓ resource-permission rules test run finished (exitCode=${process.exitCode ?? '0'})`);
}

main()
    .catch((err) => {
        console.error('✘ Resource-permission rules test harness failed:', err.message ?? err);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (testEnv) {
            await testEnv.cleanup();
        }
    });
