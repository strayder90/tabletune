/**
 * Firestore Security Rules tests — focused on the `users` identity pivot.
 *
 * Verifies the P0/P1/P2 security fixes in `.config/firebase/firestore.rules`
 * against the local Firestore emulator (rules simulator):
 *
 *   P0 — self-create pivot whitelist (role / organizationId / venueIds blocked,
 *        owner-bootstrap exception kept) AND the self-update "add role from
 *        absent" escalation vector closed (strict pivot immutability).
 *   P1 — org-mate create role-enum whitelist (never super_admin).
 *   P2 — pivot parity on org-mate update (org immutable, never super_admin),
 *        plus venueIds regression checks for the staff-management flows.
 *
 * Phase 2 (resource bitmasks): the org-admin create/update/delete branches are
 * now gated by `can('staff', <action>)` on top of the same org-scope clauses.
 * A manager therefore needs a PROVISIONED role document plus a `roleId` on
 * their user doc to manage staff at all — an un-provisioned manager resolves a
 * mask of 0 and is denied. MANAGER_UID below is seeded exactly that way, with
 * the shipped org-default Manager payload (staff: 7) from
 * src/modules/permissions/constants/roleCatalog.ts. The venue_owner actor needs
 * no role document: `can()` bypasses for venue_owner.
 *
 * Run with:
 *   npm run test:rules          # requires Java >= 21 for the Firestore emulator
 *
 * If the host has no Java, run inside a Java-capable container (see
 * docs/security/fix-plan.md "How to re-verify locally"):
 *   docker run --rm -v "$PWD:/workspace" -w /workspace node:22 bash -lc \
 *     "curl -fsSL -o /tmp/jre.tar.gz 'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jre/hotspot/normal/eclipse' && \
 *      mkdir -p /opt/java && tar -xzf /tmp/jre.tar.gz -C /opt/java --strip-components=1 && \
 *      export JAVA_HOME=/opt/java && export PATH=\$JAVA_HOME/bin:\$PATH && npm run test:rules"
 */
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

import {
    assertFails,
    assertSucceeds,
    initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {getDoc} from 'firebase/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_PATH = path.join(__dirname, '..', '..', '.config', 'firebase', 'firestore.rules');

// Actor identities
const REGISTER_UID = 'user-attacker'; // fresh self-register, no users doc yet
const ALICE_UID = 'user-alice'; // register-style doc WITHOUT a role (P0 update vector)
const OWNER_UID = 'user-owner'; // venue_owner of org-OWNER (org id == uid: owner-bootstrap org)
const ORG_A = 'org-a';
const ADMIN_UID = 'user-admin'; // venue_owner of org-a
const MANAGER_UID = 'user-manager'; // manager of org-a
const STAFF_UID = 'user-staff'; // hostess of org-a
const MATE_UID = 'user-mate'; // org-mate of org-a (assigned to venue-a)
const VENUE_A = 'venue-a';

let testEnv;

/** Assert the awaited promise resolves. */
function allow(operation, label) {
    return assertSucceeds(operation).then(
        () => console.log(`  ✔ ALLOWED  ${label}`),
        (e) => {
            console.error(`  ✘ DENIED/ERROR but expected ALLOWED — ${label}\n${e.toString()}`);
            process.exitCode = 1;
        },
    );
}

/** Assert the awaited promise rejects (permission denied). */
function deny(operation, label) {
    return assertFails(operation).then(
        () => console.log(`  ✔ DENIED   ${label}`),
        (e) => {
            console.error(`  ✘ ALLOWED but expected DENIED — ${label}\n${e.toString()}`);
            process.exitCode = 1;
        },
    );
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

    // Seed actor users docs under security-disabled context
    // (these represent pre-existing identity docs that the rules must respect).
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const fs = ctx.firestore();

        // Owner with a single-owner bootstrap org (orgId == uid)
        await fs.doc(`users/${OWNER_UID}`).set({
            uid: OWNER_UID,
            role: 'venue_owner',
            organizationId: OWNER_UID,
            venueIds: [],
            isActive: true,
        });
        // Register-style doc with NO pivot fields (P0 update-vector fixture)
        await fs.doc(`users/${ALICE_UID}`).set({
            uid: ALICE_UID,
            email: 'alice@example.com',
        });
        // Org-a actors
        await fs.doc(`users/${ADMIN_UID}`).set({
            uid: ADMIN_UID,
            role: 'venue_owner',
            organizationId: ORG_A,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${MANAGER_UID}`).set({
            uid: MANAGER_UID,
            role: 'manager',
            organizationId: ORG_A,
            // Phase 2: a manager only passes can('staff', …) through a role doc.
            roleId: `${ORG_A}:manager`,
            venueIds: [],
            isActive: true,
        });
        await fs.doc(`users/${STAFF_UID}`).set({
            uid: STAFF_UID,
            role: 'hostess',
            organizationId: ORG_A,
            venueIds: [VENUE_A],
            isActive: true,
        });
        await fs.doc(`users/${MATE_UID}`).set({
            uid: MATE_UID,
            role: 'staff',
            organizationId: ORG_A,
            venueIds: [VENUE_A],
            isActive: true,
        });
        // Org-default Manager role doc — mirrors DEFAULT_ROLE_MASK_BY_KIND.manager
        // (venues:1, floors:15, tables:15, events:7, reservations:15, staff:7).
        await fs.doc(`roles/${ORG_A}:manager`).set({
            uid: `${ORG_A}:manager`,
            name: 'Manager',
            description: 'Manages daily operations for one venue — staff, tables and reservations.',
            kind: 'manager',
            permissions: {venues: 1, floors: 15, tables: 15, events: 7, reservations: 15, staff: 7},
            capabilities: {
                'dashboard.view': true,
                'activityLogs.view': true,
                'venues.switch': false,
                'roles.manage': true,
            },
            organizationId: ORG_A,
        });

        // Venue + org fixtures for regression reads
        await fs.doc(`venues/${VENUE_A}`).set({
            ownerId: ADMIN_UID,
            organizationId: ORG_A,
            name: 'Venue A',
        });
    });

    // ────────────────────────────────────────────────────────────────────────
    console.log('\nP0 — users self-create pivot whitelist');
    // ────────────────────────────────────────────────────────────────────────
    const register = testEnv.authenticatedContext(REGISTER_UID);

    await allow(
        register.firestore().doc(`users/${REGISTER_UID}`).set({
            uid: REGISTER_UID,
            email: 'attacker@example.com',
        }),
        'self-create {uid, email} (plain register)',
    );
    await deny(
        register.firestore().doc('users/attacker-role').set({
            uid: 'attacker-role',
            email: 'a@b.c',
            role: 'super_admin',
        }),
        'self-create with role: super_admin  ← GOAL #4 canonical case',
    );
    await deny(
        register.firestore().doc('users/attacker-owner').set({
            uid: 'attacker-owner',
            email: 'a@b.c',
            role: 'venue_owner',
        }),
        'self-create with role: venue_owner (no bootstrap org)',
    );
    await deny(
        register.firestore().doc('users/attacker-org').set({
            uid: 'attacker-org',
            email: 'a@b.c',
            organizationId: 'other-org',
        }),
        'self-create with forged organizationId',
    );
    await deny(
        register.firestore().doc('users/attacker-venues').set({
            uid: 'attacker-venues',
            email: 'a@b.c',
            venueIds: [VENUE_A],
        }),
        'self-create with venueIds assigned',
    );
    await allow(
        testEnv.authenticatedContext('attacker-clean').firestore().doc('users/attacker-clean').set({
            uid: 'attacker-clean',
            email: 'a@b.c',
            firstName: 'Jane',
            lastName: 'Doe',
            venueIds: [],
        }),
        'self-create identity fields + empty venueIds []',
    );

    console.log('\nP0 — owner-bootstrap exception (kept on purpose)');
    await allow(
        testEnv.authenticatedContext(OWNER_UID).firestore().doc(`users/${OWNER_UID}`).set({
            uid: OWNER_UID,
            email: 'owner@x.com',
            role: 'venue_owner',
            organizationId: OWNER_UID,
            venueIds: [],
            isActive: true,
        }),
        'owner-bootstrap: role venue_owner + organizationId == uid',
    );
    await deny(
        testEnv.authenticatedContext(OWNER_UID).firestore().doc(`users/${OWNER_UID}`).set({
            uid: OWNER_UID,
            email: 'owner@x.com',
            role: 'super_admin',
            organizationId: OWNER_UID,
        }),
        'owner-bootstrap variant: role super_admin (org == uid still denied)',
    );

    console.log('\nP0 — self-update strict pivot immutability (2nd escalation vector)');
    const alice = testEnv.authenticatedContext(ALICE_UID);
    await deny(
        alice.firestore().doc(`users/${ALICE_UID}`).update({role: 'super_admin'}),
        'register-doc adds role: super_admin via self-update',
    );
    await deny(
        alice.firestore().doc(`users/${ALICE_UID}`).update({venueIds: [VENUE_A]}),
        'register-doc adds venueIds via self-update',
    );
    const owner = testEnv.authenticatedContext(OWNER_UID);
    await allow(
        owner.firestore().doc(`users/${OWNER_UID}`).update({firstName: 'Venue'}),
        'owner self-updates profile (non-pivot)',
    );
    await deny(
        owner.firestore().doc(`users/${OWNER_UID}`).update({role: 'super_admin'}),
        'owner self-update role → super_admin',
    );
    await deny(
        owner.firestore().doc(`users/${OWNER_UID}`).update({organizationId: ORG_A}),
        'owner self-update organizationId → other org',
    );
    // NOTE: a venue_owner is an org-admin of their own org, so venueIds remain
    // admin-manageable on their own doc via the org-mate branch (venueIds is
    // assignment metadata — the rules never authorize off it). The real guard
    // is that NON-admin users cannot self-assign venues; see below.
    const staff = testEnv.authenticatedContext(STAFF_UID);
    await deny(
        staff.firestore().doc(`users/${STAFF_UID}`).update({venueIds: [VENUE_A, 'venue-b']}),
        'hostess self-update adds venueIds (non-admin cannot self-assign venues)',
    );
    await deny(
        staff.firestore().doc(`users/${STAFF_UID}`).update({role: 'manager'}),
        'hostess self-update changes own role',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\nP1 — org-mate create: role-enum whitelist (never super_admin)');
    // ────────────────────────────────────────────────────────────────────────
    const admin = testEnv.authenticatedContext(ADMIN_UID);
    await allow(
        admin.firestore().doc(`users/${MATE_UID}`).set({
            uid: MATE_UID,
            role: 'staff',
            organizationId: ORG_A,
            isActive: true,
        }),
        'org-admin (venue_owner) creates org-mate role: staff',
    );
    await allow(
        testEnv.authenticatedContext(MANAGER_UID).firestore().doc('users/user-mate2').set({
            role: 'manager',
            organizationId: ORG_A,
            isActive: true,
        }),
        'manager creates org-mate role: manager (enum)',
    );
    await deny(
        admin.firestore().doc('users/user-mate3').set({
            role: 'super_admin',
            organizationId: ORG_A,
        }),
        'org-admin creates org-mate role: super_admin  ← GOAL #4 case 2',
    );
    await deny(
        admin.firestore().doc('users/user-mate4').set({
            role: 'staff',
            organizationId: 'other-org',
        }),
        'org-admin creates org-mate in a different org',
    );
    await deny(
        testEnv.authenticatedContext(STAFF_UID).firestore().doc('users/user-mate5').set({
            role: 'staff',
            organizationId: ORG_A,
        }),
        'hostess cannot create org-mates at all',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\nP2 — pivot parity on org-mate update');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        admin.firestore().doc(`users/${MATE_UID}`).update({role: 'hostess'}),
        'org-admin promotes org-mate staff → hostess (enum)',
    );
    await deny(
        admin.firestore().doc(`users/${MATE_UID}`).update({role: 'super_admin'}),
        'org-admin sets org-mate role → super_admin',
    );
    await deny(
        admin.firestore().doc(`users/${MATE_UID}`).update({organizationId: 'other-org'}),
        'org-admin moves org-mate to another org',
    );
    await allow(
        admin.firestore().doc(`users/${MATE_UID}`).update({venueIds: [VENUE_A, 'venue-b']}),
        'org-admin adds venue assignment (staff management)',
    );
    await allow(
        admin.firestore().doc(`users/${MATE_UID}`).update({venueIds: [VENUE_A]}),
        'org-admin removes venue assignment (staff management)',
    );
    await deny(
        testEnv.authenticatedContext(STAFF_UID).firestore().doc(`users/${MATE_UID}`).update({
            firstName: 'X',
        }),
        'hostess cannot update an org-mate user doc',
    );

    // ────────────────────────────────────────────────────────────────────────
    console.log('\nRegression — onboarding/org-scope continuity');
    // ────────────────────────────────────────────────────────────────────────
    await allow(
        owner.firestore().doc(`venues/venue-x`).set({
            ownerId: OWNER_UID,
            organizationId: OWNER_UID,
            name: 'Venue X',
        }),
        'owner creates venue in own bootstrap org',
    );
    await allow(
        getDoc(admin.firestore().doc(`venues/${VENUE_A}`)),
        'org member reads venue in their org',
    );
    await deny(
        testEnv
            .unauthenticatedContext()
            .firestore()
            .doc('users/attacker-noauth')
            .set({uid: 'attacker-noauth', email: 'x@y.z'}),
        'unauthenticated users create denied',
    );

    console.log(`\n✓ rules test run finished (exitCode=${process.exitCode ?? '0'})`);
}

main()
    .catch((err) => {
        console.error('✘ Rules test harness failed:', err.message ?? err);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (testEnv) {
            await testEnv.cleanup();
        }
    });