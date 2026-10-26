#!/usr/bin/env node
/**
 * ────────────────────────────────────────────────────────────────────────────
 * TableTune — Organization default-roles backfill
 * ────────────────────────────────────────────────────────────────────────────
 *
 * Backfills the per-organization default role documents (Manager / Hostess /
 * Staff) for EVERY organization that already has users but never received its
 * seeds (e.g. orgs created before the org-scoped roles refactor, or orgs whose
 * owner never triggered the in-app `useRoleSeed` bootstrap).
 *
 *   • organizations are derived from DISTINCT `users.organizationId` values
 *     across the whole `users` collection (non-empty strings only);
 *   • for each org × kind (`manager | hostess | staff`) the deterministic doc
 *     `roles/<orgId>:<kind>` is checked; when it already exists it is logged
 *     `OK (exists)` and LEFT UNTOUCHED;
 *   • missing docs are planned with the canonical payload below; `createdAt` /
 *     `updatedAt` use `new Date()` (Admin SDK — the web SDK writes
 *     `serverTimestamp()`).
 *
 * SAFETY MODEL (mirrors scripts/migrate-org-roles.mjs):
 *   • DRY-RUN by default — prints exactly what would be written, writes
 *     nothing. Pass `--apply` to execute (batched ≤500 writes with a pause).
 *   • Create-missing ONLY — never touches existing docs and has NO legacy-doc
 *     upgrade branch: in-place upgrades of legacy flat-permission docs are
 *     owned by the app-side `ensureOrgDefaultRoles` (`src/services/roles.ts`),
 *     so this script deliberately stays a one-shot backfill.
 *   • Idempotent — re-running after `--apply` reports `OK (exists)` for every
 *     doc it created and plans nothing.
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *     node scripts/backfill-org-default-roles.mjs [--project <id>] [--apply]
 *
 * The service account needs Cloud Datastore / Firestore admin rights for the
 * target project (roles/datastore.owner or equivalent).
 */
import {readFile} from 'node:fs/promises';
import {initializeApp, cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';

// ── Shipping defaults (MUST mirror src/modules/permissions/constants/roleCatalog.ts
// ── and the payload written by ensureOrgDefaultRoles in src/services/roles.ts) ──
const DEFAULT_ROLE_KINDS = ['manager', 'hostess', 'staff'];

const DEFAULT_ROLE_KIND_LABELS = {
    manager: 'Manager',
    hostess: 'Hostess',
    staff: 'Staff',
};

const DEFAULT_ROLE_KIND_DESCRIPTIONS = {
    manager: 'Manages daily operations for one venue — staff, tables and reservations.',
    hostess: 'Manages guest seating and reservations.',
    staff: 'General staff — reservations and tables.',
};

// Bitmask semantics mirror src/utils/permission.ts PermissionAction:
// READ=1, CREATE=2, UPDATE=4, DELETE=8, ALL=15.
const DEFAULT_ROLE_MASK_BY_KIND = {
    manager: {
        permissions: {
            venues: 1,
            floors: 15,
            tables: 15,
            events: 7,
            reservations: 15,
            staff: 7,
        },
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'floorPreview.view': true,
            'venues.switch': false,
            'roles.manage': true,
        },
    },
    hostess: {
        permissions: {
            venues: 0,
            floors: 0,
            tables: 0,
            events: 1,
            reservations: 7,
            staff: 1,
        },
        // `venues.switch` is the half of the /venues OR gate that admits an
        // org-assigned team member: Hostess never owns a venue (so never holds
        // the `venues` READ bit) but is bound to venues via user doc `venueIds`
        // and must be able to open /venues to pick their active venue. Mirrors
        // DEFAULT_ROLE_MASK_BY_KIND.hostess in
        // src/modules/permissions/constants/roleCatalog.ts.
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'floorPreview.view': true,
            'venues.switch': true,
            'roles.manage': false,
        },
    },
    staff: {
        permissions: {
            venues: 0,
            floors: 0,
            tables: 0,
            events: 1,
            reservations: 7,
            staff: 0,
        },
        // All three seeded kinds carry ALL THREE dashboard capabilities —
        // Staff sees its own live feed and floor preview (Phase 2 decision).
        // Roles that ALREADY exist are never touched by this script; operators
        // flip them in place with scripts/upgrade-staff-dashboard-caps.mjs.
        //
        // `venues.switch: true` for the same reason as Hostess above — mirrors
        // DEFAULT_ROLE_MASK_BY_KIND.staff in roleCatalog.ts.
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'floorPreview.view': true,
            'venues.switch': true,
            'roles.manage': false,
        },
    },
};

/** Deterministic org default role doc id (mirrors `defaultRoleDocId`). */
function defaultRoleDocId(orgId, kind) {
    return `${orgId}:${kind}`;
}

// ── Argument parsing ──
const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const projectArg = (() => {
    const i = args.indexOf('--project');
    return i >= 0 && args[i + 1] ? args[i + 1] : null;
})();

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    console.error('ERROR: GOOGLE_APPLICATION_CREDENTIALS must point at a service-account JSON file.');
    process.exit(1);
}

// ── Admin SDK bootstrap (bypasses security rules — privileged operator tool) ──
let app;
try {
    const creds = JSON.parse(await readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
    app = initializeApp({
        credential: cert(creds),
        ...(projectArg ? {projectId: projectArg} : {}),
    });
} catch (error) {
    console.error('ERROR: failed to initialize Admin SDK:', error.message);
    process.exit(1);
}

const db = getFirestore(app);

console.log(`\nTableTune org default-roles backfill — ${APPLY ? 'APPLY MODE' : 'DRY RUN (no writes)'}`);
if (!APPLY) {
    console.log('Pass --apply to write the planned documents.');
}
console.log('');

// ── Phase 0: load users → distinct organizations ──
const userSnap = await db.collection('users').get();
const users = userSnap.docs.map((d) => ({id: d.id, ...d.data()}));

const orgs = [...new Set(users.map((u) => u.organizationId).filter((o) => typeof o === 'string' && o.length > 0))];

console.log(`Loaded ${users.length} user(s) → ${orgs.length} organization(s) with at least one user.\n`);

if (orgs.length === 0) {
    console.log('No organizations to backfill. Nothing to do.');
    process.exit(0);
}

// ── Phase 1: plan per org × kind ──
const rolesRef = db.collection('roles');
const batchWrites = [];
const perOrgSummary = new Map(); // orgId -> {created, skipped}

for (const orgId of orgs) {
    const summary = {created: 0, skipped: 0};
    perOrgSummary.set(orgId, summary);

    for (const kind of DEFAULT_ROLE_KINDS) {
        const roleId = defaultRoleDocId(orgId, kind);
        const existing = await rolesRef.doc(roleId).get();

        if (existing.exists) {
            console.log(`[org ${orgId}] ${kind}: OK (exists as roles/${roleId})`);
            summary.skipped += 1;
            continue;
        }

        const mask = DEFAULT_ROLE_MASK_BY_KIND[kind];
        const data = {
            name: DEFAULT_ROLE_KIND_LABELS[kind],
            description: DEFAULT_ROLE_KIND_DESCRIPTIONS[kind],
            permissions: mask.permissions,
            capabilities: mask.capabilities,
            organizationId: orgId,
            kind,
            createdBy: 'backfill-org-roles',
            updatedBy: 'backfill-org-roles',
            createdAt: new Date(),
            updatedAt: new Date(),
        };

        if (APPLY) {
            batchWrites.push({type: 'set', ref: rolesRef.doc(roleId), data});
        }
        summary.created += 1;
        console.log(`[org ${orgId}] ${kind}: → SET roles/${roleId} (${DEFAULT_ROLE_KIND_LABELS[kind]}, ${Object.keys(mask.permissions).length} permission resources + ${Object.keys(mask.capabilities).length} capabilities)`);
    }
}

// ── Phase 2: commit (batched ≤500 writes with a pause) ──
if (APPLY && batchWrites.length > 0) {
    console.log('\nCommitting writes…');
    let committed = 0;
    const CHUNK = 400;
    for (let i = 0; i < batchWrites.length; i += CHUNK) {
        const batch = db.batch();
        for (const write of batchWrites.slice(i, i + CHUNK)) {
            batch.set(write.ref, write.data);
        }
        await batch.commit();
        committed += Math.min(CHUNK, batchWrites.length - i);
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    console.log(`Committed ${committed} write(s).`);
} else if (batchWrites.length > 0) {
    console.log(`\n${batchWrites.length} write(s) pending — re-run with --apply to execute.`);
}

// ── Phase 3: summary + closing verification (independent of dry-run/apply) ──
console.log('\n── Per-organization summary ──');
for (const [orgId, {created, skipped}] of perOrgSummary) {
    console.log(`  org ${orgId}: ${created} planned/created, ${skipped} already present`);
}

const afterRoleSnap = await rolesRef.get();
const afterRoles = afterRoleSnap.docs.map((d) => ({id: d.id, ...d.data()}));
const orgDefaultCounts = new Map();
for (const r of afterRoles) {
    if (r.organizationId != null && r.kind && DEFAULT_ROLE_KINDS.includes(r.kind)) {
        orgDefaultCounts.set(r.organizationId, (orgDefaultCounts.get(r.organizationId) ?? 0) + 1);
    }
}
console.log('\n── Verification (current roles collection) ──');
console.log(`Default role docs (kind in ${DEFAULT_ROLE_KINDS.join('|')}) across ${orgDefaultCounts.size} organization(s):`);
for (const [orgId, count] of orgDefaultCounts) {
    console.log(`  org ${orgId}: ${count}/3 default roles present`);
}

if (!APPLY) {
    console.log('\nDRY RUN COMPLETE — no data was modified.');
} else {
    console.log('\nBACKFILL COMPLETE.');
}
process.exit(0);