/**
 * Firestore Security Rules tests — organization-scoped roles bitmask refactor.
 *
 * Verifies the rewritten `roles` match block in
 * `.config/firebase/firestore.rules` plus the `roleId` assignment guards on
 * the `users` collection:
 *
 *   • Org isolation — roles are only readable/listed inside their own org;
 *     cross-org reads/writes are denied everywhere.
 *   • Create = the org-default SEED path (`ensureOrgDefaultRoles`): org admins
 *     (venue_owner / manager) may create a NEW role doc in their own org ONLY
 *     when `kind` is one of the three fixed seeded defaults (manager / hostess
 *     / staff). Arbitrary custom-role creation is blocked at the rule layer;
 *     super_admin can still create anything.
 *   • Update — org admins (venue_owner / manager) may re-name/re-permission
 *     ANY role doc in their own org; `organizationId` stays immutable.
 *   • Delete — super_admin ONLY. Roles are never user-deletable (the three
 *     defaults are fixed; a delete would orphan assigned users).
 *   • roleId assignment — an org-admin may only assign a roleId that refers to
 *     an EXISTING role doc in the caller's own org (dangling/cross-org denied),
 *     and a user can never add/change/remove their own roleId via self-update.
 *
 * Phase 2 (resource bitmasks): the `users` org-admin branches are additionally
 * gated by `can('staff', <action>)`. A manager therefore needs a PROVISIONED
 * role document plus a `roleId` on their user doc to assign roles; MANAGER_A_UID
 * below is seeded with the org-default Manager role (staff: 7, the shipped
 * DEFAULT_ROLE_MASK_BY_KIND.manager payload). The venue_owner actors bypass
 * `can()` and stay role-document-free by design.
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
import {getDocs, collection, query, where} from 'firebase/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_PATH = path.join(__dirname, '..', '..', '.config', 'firebase', 'firestore.rules');

// Actor identities (org-a / org-b are independent organizations)
const ORG_A = 'org-a';
const ORG_B = 'org-b';
const OWNER_A_UID = 'role-owner-a'; // venue_owner of org-a
const MANAGER_A_UID = 'role-manager-a'; // manager of org-a
const HOSTESS_A_UID = 'role-hostess-a'; // hostess of org-a
const OWNER_B_UID = 'role-owner-b'; // venue_owner of org-b
const STAFF_A_UID = 'role-staff-a'; // org-mate (staff) of org-a, target of roleId writes
const SUPER_ADMIN_UID = 'role-super'; // super_admin — role delete is super_admin-only

// Seeded role docs (org-scoped, bitmask shape + kind for the defaults)
const ROLE_A_MANAGER = `${ORG_A}:manager`;
const ROLE_A_CUSTOM = 'org-a:bouncer';
const ROLE_B_MANAGER = `${ORG_B}:manager`;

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
 * Org role doc payload helper — canonical bitmask shape: `permissions` is a
 * CRUD-mask map, `capabilities` a boolean-flag map. No `type` field anymore;
 * seeded defaults additionally carry `kind` (manager | hostess | staff).
 */
function roleData(organizationId, overrides = {}) {
    return {
        name: 'Role',
        description: 'role',
        permissions: {reservations: 7},
        capabilities: {'dashboard.view': true},
        organizationId,
        ...overrides,
    };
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

    // Seed identity docs + role fixtures under security-disabled context.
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
            // Phase 2: a manager only passes can('staff', …) through a role doc.
            roleId: ROLE_A_MANAGER,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${HOSTESS_A_UID}`).set({
            uid: HOSTESS_A_UID,
            role: 'hostess',
            organizationId: ORG_A,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${STAFF_A_UID}`).set({
            uid: STAFF_A_UID,
            role: 'staff',
            organizationId: ORG_A,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${OWNER_B_UID}`).set({
            uid: OWNER_B_UID,
            role: 'venue_owner',
            organizationId: ORG_B,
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

        // Org-scoped role docs — same name/kind exists in BOTH orgs under
        // different ids to prove independence.
        await fs.doc(`roles/${ROLE_A_MANAGER}`).set(roleData(ORG_A, {
            name: 'Manager',
            kind: 'manager',
            // Shipped org-default Manager masks (roleCatalog.ts) — `staff: 7`
            // is what lets MANAGER_A_UID manage users under Phase 2.
            permissions: {venues: 1, floors: 15, tables: 15, events: 7, reservations: 15, staff: 7},
        }));
        await fs.doc(`roles/${ROLE_A_CUSTOM}`).set(roleData(ORG_A, {
            name: 'Bouncer',
        }));
        await fs.doc(`roles/${ROLE_B_MANAGER}`).set(roleData(ORG_B, {
            name: 'Manager',
            kind: 'manager',
        }));
    });

    const superAdmin = testEnv.authenticatedContext(SUPER_ADMIN_UID);
    const ownerA = testEnv.authenticatedContext(OWNER_A_UID);
    const managerA = testEnv.authenticatedContext(MANAGER_A_UID);
    const hostessA = testEnv.authenticatedContext(HOSTESS_A_UID);
    const ownerB = testEnv.authenticatedContext(OWNER_B_UID);

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n1 — Org isolation: reads and lists');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        ownerA.firestore().doc(`roles/${ROLE_A_MANAGER}`).get(),
        'venue_owner reads an org-a role',
    );
    await allow(
        managerA.firestore().doc(`roles/${ROLE_A_MANAGER}`).get(),
        'manager reads an org-a role',
    );
    await allow(
        hostessA.firestore().doc(`roles/${ROLE_A_CUSTOM}`).get(),
        'hostess (org member) reads an org-a role',
    );
    await allow(
        getDocs(query(collection(ownerA.firestore(), 'roles'), where('organizationId', '==', ORG_A))),
        'venue_owner lists org-a roles (single org-scoped query)',
    );
    await deny(
        ownerA.firestore().doc(`roles/${ROLE_B_MANAGER}`).get(),
        'venue_owner reads an org-b role ← cross-org read denied',
    );
    await deny(
        managerA.firestore().doc(`roles/${ROLE_B_MANAGER}`).get(),
        'manager reads an org-b role ← cross-org read denied',
    );
    await deny(
        getDocs(query(collection(ownerB.firestore(), 'roles'), where('organizationId', '==', ORG_A))),
        'owner-b lists org-a roles ← cross-org list denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n2 — Create: org admins seed the 3 default kinds only (no custom roles)');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        ownerA.firestore().doc('roles/org-a:manager-seed').set(roleData(ORG_A, {
            name: 'Manager',
            kind: 'manager',
        })),
        'venue_owner seeds a manager default role in own org',
    );
    await allow(
        managerA.firestore().doc('roles/org-a:hostess-seed').set(roleData(ORG_A, {
            name: 'Hostess',
            kind: 'hostess',
        })),
        'manager seeds a hostess default role in own org',
    );
    await allow(
        superAdmin.firestore().doc('roles/org-a:super-custom').set(roleData(ORG_A, {
            name: 'Super Custom',
        })),
        'super_admin creates any role (including custom, no kind)',
    );
    await deny(
        ownerA.firestore().doc('roles/org-a:new-custom').set(roleData(ORG_A, {name: 'Greeter'})),
        'venue_owner creates a custom role (no kind) ← denied — fixed three defaults only',
    );
    await deny(
        managerA.firestore().doc('roles/org-a:manager-made').set(roleData(ORG_A, {name: 'Vibe Check'})),
        'manager creates a custom role (no kind) ← denied',
    );
    await deny(
        ownerA.firestore().doc('roles/org-a:wrong-kind').set(roleData(ORG_A, {
            name: 'Bouncer',
            kind: 'bouncer',
        })),
        'role create with a kind outside the default whitelist ← denied',
    );
    await deny(
        hostessA.firestore().doc('roles/org-a:hostess-made').set(roleData(ORG_A, {
            name: 'Staff',
            kind: 'staff',
        })),
        'hostess cannot create roles (even a default kind)',
    );
    await deny(
        ownerA.firestore().doc('roles/org-b:cross-create').set(roleData(ORG_B, {
            name: 'Manager',
            kind: 'manager',
        })),
        'venue_owner seeds a default in another org ← cross-org create denied',
    );
    await deny(
        ownerA.firestore().doc('roles/org-a:no-org').set(roleData(null, {
            name: 'Manager',
            kind: 'manager',
        })),
        'role create without an organizationId is rejected',
    );
    await deny(
        testEnv.unauthenticatedContext().firestore().doc('roles/anon-role').set(roleData(ORG_A, {
            name: 'Manager',
            kind: 'manager',
        })),
        'unauthenticated role create denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n3 — Update: rename/re-permission any org role; organizationId immutable');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        ownerA.firestore().doc(`roles/${ROLE_A_MANAGER}`).update({
            name: 'Renamed Manager', // venue_owner may rename any org role
            permissions: {reservations: 15, staff: 7},
        }),
        'venue_owner renames + re-permissions the org default Manager',
    );
    await allow(
        managerA.firestore().doc(`roles/${ROLE_A_CUSTOM}`).update({
            permissions: {reservations: 7},
            capabilities: {'dashboard.view': true},
        }),
        'manager updates permissions of an org role',
    );
    await deny(
        ownerA.firestore().doc(`roles/${ROLE_A_MANAGER}`).update({organizationId: ORG_B}),
        'venue_owner moves a role to another org ← organizationId immutable',
    );
    await deny(
        hostessA.firestore().doc(`roles/${ROLE_A_MANAGER}`).update({description: 'X'}),
        'hostess cannot update roles',
    );
    await deny(
        ownerB.firestore().doc(`roles/${ROLE_A_MANAGER}`).update({description: 'X'}),
        'owner-b updates an org-a role ← cross-org update denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n4 — Delete: super_admin only (roles are never user-deletable)');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        superAdmin.firestore().doc('roles/org-a:super-custom').delete(),
        'super_admin deletes a custom role doc',
    );
    await allow(
        superAdmin.firestore().doc(`roles/${ROLE_A_CUSTOM}`).delete(),
        'super_admin deletes the org-a custom role',
    );
    await deny(
        ownerA.firestore().doc(`roles/${ROLE_A_MANAGER}`).delete(),
        'venue_owner deletes the org default Manager ← denied — delete is super_admin-only',
    );
    await deny(
        managerA.firestore().doc(`roles/${ROLE_A_MANAGER}`).delete(),
        'manager cannot delete roles',
    );
    await deny(
        hostessA.firestore().doc(`roles/${ROLE_A_MANAGER}`).delete(),
        'hostess cannot delete roles',
    );
    await deny(
        ownerB.firestore().doc(`roles/${ROLE_A_MANAGER}`).delete(),
        'owner-b deletes an org-a role ← cross-org delete denied',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\n5 — roleId assignment: must reference an existing role in the SAME org');
    // Section 4 deleted the org-a custom role via super_admin — re-seed a
    // fresh custom role so the assignment tests target live docs (the seeded
    // defaults are fixed and were never deletable by org admins).
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const fs = ctx.firestore();
        await fs.doc(`roles/${ROLE_A_CUSTOM}`).set(roleData(ORG_A, {
            name: 'Bouncer',
        }));
    });
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        ownerA.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: ROLE_A_MANAGER, // exists, org-a == caller org
        }),
        'venue_owner assigns an org-a roleId to an org-mate',
    );
    await deny(
        ownerA.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: ROLE_B_MANAGER, // exists but lives in org-b
        }),
        'venue_owner assigns a cross-org roleId ← denied',
    );
    await deny(
        ownerA.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: 'does-not-exist',
        }),
        'venue_owner assigns a dangling roleId ← denied',
    );
    await allow(
        ownerA.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: null, // unassignment is always fine
        }),
        'venue_owner clears a roleId (null)',
    );
    await allow(
        ownerA.firestore().doc('users/new-mate').set({
            uid: 'new-mate',
            role: 'staff',
            organizationId: ORG_A,
            roleId: ROLE_A_MANAGER,
        }),
        'venue_owner creates an org-mate with an org-owned roleId',
    );
    await deny(
        ownerB.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: ROLE_A_MANAGER, // owner-b's own org roleId for org-a user's org... mismatch
        }),
        'owner-b assigns an org-a roleId to an org-a user ← cross-org assignment denied',
    );
    await allow(
        managerA.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: ROLE_A_CUSTOM,
        }),
        'manager assigns an org-owned roleId (manager writes roleId too)',
    );

    // Self-update can never add/change/remove roleId (pivot-immutability parity)
    const staffA = testEnv.authenticatedContext(STAFF_A_UID);
    await deny(
        staffA.firestore().doc(`users/${STAFF_A_UID}`).update({
            roleId: ROLE_A_MANAGER, // self-add — roleId is admin-assigned only
        }),
        'staff self-update adds a roleId ← denied',
    );

    console.log(`\n✓ roles rules test run finished (exitCode=${process.exitCode ?? '0'})`);
}

main()
    .catch((err) => {
        console.error('✘ Roles rules test harness failed:', err.message ?? err);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (testEnv) {
            await testEnv.cleanup();
        }
    });