/**
 * Firestore Security Rules tests — global `permissions` reference catalog.
 *
 * Verifies the `permissions` match block in
 * `.config/firebase/firestore.rules`:
 *
 *   • Read — any authenticated user (global reference data, no PII);
 *     unauthenticated get/list are denied.
 *   • Create — the idempotent SEED path (`ensurePermissions` skips existing
 *     docs): an authenticated caller may create a NOT-YET-EXISTING catalog
 *     doc (`!exists(...)` guard); a second create of the SAME id is denied,
 *     so existing catalog entries can never be overwritten by the seed
 *     (re-sets fall through to the super_admin-only update rule).
 *   • Update — super_admin ONLY (global catalog — admin-only mutation).
 *   • Delete — super_admin ONLY.
 *
 * Fixture doc ids mirror the 10 shipped entries of
 * `DEFAULT_PERMISSIONS_CATALOG`
 * (src/modules/permissions/constants/roleCatalog.ts): 6 CRUD resources
 * (venues, floors, tables, events, reservations, staff) + 4 capability
 * flags (dashboard.view, activityLogs.view, floorPreview.view, analytics.view, roles.manage).
 * No removed/stale permission ids are used.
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
import {collection, getDocs} from 'firebase/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_PATH = path.join(__dirname, '..', '..', '.config', 'firebase', 'firestore.rules');

// Actor identities — `users/<uid>` docs are seeded so the rules' identity
// helper (getUserRole, used by isSuperAdmin) resolves; same mechanism as
// roles-rules.test.mjs.
const ORG_A = 'org-a';
const OWNER_A_UID = 'perm-owner-a'; // venue_owner of org-a (org admin)
const MANAGER_A_UID = 'perm-manager-a'; // manager of org-a (org admin)
const SUPER_ADMIN_UID = 'perm-super'; // super_admin — catalog update/delete only

// CRUD action bits: READ=1 | CREATE=2 | UPDATE=4 | DELETE=8
// (mirrors src/utils/permission.ts CRUD_ACTION_BITS).
const CRUD_ACTION_BITS = [1, 2, 4, 8];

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

/**
 * Catalog doc payload helper — mirrors the shape `ensurePermissions` writes
 * for a `DEFAULT_PERMISSIONS_CATALOG` entry: deterministic id, name /
 * description, group meta, type ('crud' | 'capability') and the
 * resource/actions or capability field for the respective kind.
 */
function permData(id, overrides = {}) {
    return {
        id,
        name: id,
        description: `Permission catalog entry: ${id}`,
        groupId: 'dashboard',
        groupLabel: 'Dashboard',
        type: 'capability',
        capability: id,
        createdAt: '2026-09-01T00:00:00.000Z',
        updatedAt: '2026-09-01T00:00:00.000Z',
        ...overrides,
    };
}

/** CRUD-kind catalog fixture (6 resources: venues, floors, tables, events, reservations, staff). */
function crudPermData(id, groupId, groupLabel) {
    return permData(id, {
        description: `Create, edit and manage ${id}.`,
        groupId,
        groupLabel,
        type: 'crud',
        resource: id,
        actions: CRUD_ACTION_BITS,
    });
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

    // Seed actor users + realistic catalog fixtures (ids from
    // DEFAULT_PERMISSIONS_CATALOG) under security-disabled context.
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const fs = ctx.firestore();

        await fs.doc(`users/${OWNER_A_UID}`).set({
            uid: OWNER_A_UID,
            role: 'venue_owner',
            organizationId: ORG_A,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${MANAGER_A_UID}`).set({
            uid: MANAGER_A_UID,
            role: 'manager',
            organizationId: ORG_A,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${SUPER_ADMIN_UID}`).set({
            uid: SUPER_ADMIN_UID,
            role: 'super_admin',
            organizationId: ORG_A,
            venueIds: [],
            isActive: true,
        });

        await fs.doc('permissions/dashboard.view').set(permData('dashboard.view', {
            name: 'View Dashboard',
            description: 'View the operations dashboard.',
        }));
        await fs.doc('permissions/reservations').set(crudPermData('reservations', 'reservations', 'Reservations'));
        await fs.doc('permissions/events').set(crudPermData('events', 'operations', 'Operations'));
    });

    const superAdmin = testEnv.authenticatedContext(SUPER_ADMIN_UID);
    const ownerA = testEnv.authenticatedContext(OWNER_A_UID);
    const managerA = testEnv.authenticatedContext(MANAGER_A_UID);
    const anon = testEnv.unauthenticatedContext();

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n1 — Read: any authenticated user (get + list)');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        ownerA.firestore().doc('permissions/dashboard.view').get(),
        'venue_owner reads a seeded capability doc',
    );
    await allow(
        managerA.firestore().doc('permissions/reservations').get(),
        'manager reads a seeded crud doc',
    );
    await allow(
        getDocs(collection(managerA.firestore(), 'permissions')),
        'manager lists the whole catalog collection',
    );
    await deny(
        anon.firestore().doc('permissions/reservations').get(),
        'unauthenticated get of a catalog doc ← denied',
    );
    await deny(
        getDocs(collection(anon.firestore(), 'permissions')),
        'unauthenticated catalog list ← denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n2 — Create: idempotent seed path (!exists guard)');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        managerA.firestore().doc('permissions/venues').set(crudPermData('venues', 'venue', 'Venue')),
        'manager seeds a NEW catalog id (venues)',
    );
    await allow(
        ownerA.firestore().doc('permissions/floors').set(crudPermData('floors', 'venue', 'Venue')),
        'venue_owner seeds a NEW catalog id (floors)',
    );
    await deny(
        managerA.firestore().doc('permissions/venues').set(crudPermData('venues', 'venue', 'Venue')),
        'second create of the SAME id (venues) ← denied — seed never overwrites',
    );
    await deny(
        ownerA.firestore().doc('permissions/reservations').set(crudPermData('reservations', 'reservations', 'Reservations')),
        're-create of a pre-seeded id (reservations) ← denied',
    );
    await allow(
        ownerA.firestore().doc('permissions/venues').get(),
        'venue_owner reads the just-seeded venues doc',
    );
    await deny(
        testEnv.authenticatedContext('stranger').firestore().doc('permissions/junk').set(permData('junk')),
        'a login without an account document seeds the catalog ← denied',
    );
    await deny(
        anon.firestore().doc('permissions/roles.manage').set(permData('roles.manage', {
            name: 'Manage Roles',
            description: 'Edit roles and their permissions.',
            groupId: 'administration',
            groupLabel: 'Administration',
        })),
        'unauthenticated catalog create ← denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n3 — Update: super_admin ONLY');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        superAdmin.firestore().doc('permissions/reservations').update({
            description: 'Updated by super_admin.',
        }),
        'super_admin updates a catalog doc',
    );
    await deny(
        managerA.firestore().doc('permissions/dashboard.view').update({
            description: 'X',
        }),
        'manager updates a catalog doc ← denied — admin-only mutation',
    );
    await deny(
        ownerA.firestore().doc('permissions/reservations').update({
            description: 'X',
        }),
        'venue_owner updates a catalog doc ← denied',
    );
    await deny(
        anon.firestore().doc('permissions/dashboard.view').update({
            description: 'X',
        }),
        'unauthenticated catalog update ← denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n4 — Delete: super_admin ONLY');
    // ────────────────────────────────────────────────────────────────────────
    await deny(
        managerA.firestore().doc('permissions/events').delete(),
        'manager deletes a catalog doc ← denied — admin-only mutation',
    );
    await deny(
        ownerA.firestore().doc('permissions/reservations').delete(),
        'venue_owner deletes a catalog doc ← denied',
    );
    await allow(
        superAdmin.firestore().doc('permissions/events').delete(),
        'super_admin deletes a catalog doc (events)',
    );
    await deny(
        anon.firestore().doc('permissions/dashboard.view').delete(),
        'unauthenticated catalog delete ← denied',
    );

    console.log(`\n✓ permissions rules test run finished (exitCode=${process.exitCode ?? '0'})`);
}

main()
    .catch((err) => {
        console.error('✘ Permissions rules test harness failed:', err.message ?? err);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (testEnv) {
            await testEnv.cleanup();
        }
    });