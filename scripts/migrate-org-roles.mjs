#!/usr/bin/env node
/**
 * ────────────────────────────────────────────────────────────────────────────
 * TableTune — Organization-Scoped Roles migration
 * ────────────────────────────────────────────────────────────────────────────
 *
 * Migrates the legacy GLOBAL role model (`roles/<id>` with
 * `organizationId: null`, `type: 'system'`, seeded once app-wide) to the
 * organization-owned model:
 *
 *   • every role belongs to exactly ONE organization (`roles/<orgId>:<kind>`
 *     or auto-id, `organizationId: <orgId>`, `type: 'custom'`);
 *   • each organization owns its own default Manager / Hostess / Staff docs
 *     (independent ids + permissions);
 *   • users are REBOUND from the coarse `role` enum onto `roleId` pointing at
 *     their own organization's role document.
 *
 * SAFETY MODEL (mirrors docs/security/roles-refactor.md):
 *   • DRY-RUN by default — prints exactly what would change, writes nothing.
 *     Pass `--apply` to write.
 *   • Per-org default roles COPY the permission sets of the existing global
 *     system role docs when present (so existing configuration is preserved);
 *     only when a legacy doc is absent do we fall back to the shipped catalog.
 *   • GLOBAL ROLE DOCS ARE NEVER DELETED WITHOUT CONSENT AND SAFETY CHECKS.
 *     Pass `--delete-global` (with `--apply`) to remove them AFTER verifying
 *     no user (in any org) still references a global role id via `roleId`.
 *   • Idempotent — safe to re-run; existing org docs are left untouched, and so
 *     is everybody whose roleId already names a role of their own organization
 *     (a custom role is stored as `role: 'staff'` plus its roleId).
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *     node scripts/migrate-org-roles.mjs [--project <id>] [--apply] [--delete-global]
 *
 * The service account needs the Cloud Datastore / Firestore Admin role for the
 * target project. Run from the repo root so app constants can be imported.
 */
import {readFile} from 'node:fs/promises';
import {initializeApp, cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';

// ── Shipping defaults (must mirror src/modules/permissions/constants/roleCatalog.ts) ──
// manager = all 15 minus VENUE_MANAGE (venues.manage, floors.manage)
// hostess = DASHBOARD + staff.view + RESERVATION
// staff   = dashboard.view + RESERVATION
const CATALOG_DEFAULTS = {
    manager: [
        'dashboard.view', 'activityLogs.view',
        'tables.manage',
        'reservations.view', 'reservations.create', 'reservations.edit',
        'staff.view', 'staff.create', 'staff.update', 'staff.delete',
    ],
    hostess: [
        'dashboard.view', 'activityLogs.view',
        'staff.view',
        'reservations.view', 'reservations.create', 'reservations.edit',
    ],
    staff: [
        'dashboard.view',
        'reservations.view', 'reservations.create', 'reservations.edit',
    ],
};

const DEFAULT_KINDS = ['manager', 'hostess', 'staff'];
const DEFAULT_LABELS = {manager: 'Manager', hostess: 'Hostess', staff: 'Staff'};
const DEFAULT_DESCRIPTIONS = {
    manager: 'Manages daily operations for one venue — staff, tables and reservations.',
    hostess: 'Manages guest seating and reservations.',
    staff: 'General staff — reservations and tables.',
};

/** Deterministic org default role doc id (mirrors `defaultRoleDocId`). */
function defaultRoleDocId(orgId, kind) {
    return `${orgId}:${kind}`;
}

// ── Argument parsing ──
const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const DELETE_GLOBAL = args.includes('--delete-global');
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

console.log(`\nTableTune role migration — ${APPLY ? 'APPLY MODE' : 'DRY RUN (no writes)'}`);
if (!APPLY) {
    console.log('Pass --apply to write changes. Pass --apply --delete-global to also remove legacy global role docs.');
}
console.log('');

// ── Phase 0: load all data ──
const [userSnap, roleSnap] = await Promise.all([db.collection('users').get(), db.collection('roles').get()]);

const users = userSnap.docs.map((d) => ({id: d.id, ...d.data()}));
const roles = roleSnap.docs.map((d) => ({id: d.id, ...d.data()}));

const legacyGlobalRoles = roles.filter((r) => r.organizationId == null);
const legacyGlobalById = new Map(legacyGlobalRoles.map((r) => [r.id, r]));
const orgs = [...new Set(users.map((u) => u.organizationId).filter((o) => typeof o === 'string' && o.length > 0))];

console.log(`Loaded ${users.length} user(s), ${roles.length} role doc(s), ${orgs.length} organization(s).`);
console.log(`Legacy global role docs: ${legacyGlobalRoles.map((r) => r.id).join(', ') || '(none)'}\n`);

// ── Phase 1: per-org default roles ──
const orgRolePlans = new Map(); // orgId -> Map<kind, {roleId, permissions, source}>
const batchWrites = [];

for (const orgId of orgs) {
    const plan = new Map();
    const existingOrgRoles = roles.filter((r) => r.organizationId === orgId);
    const existingByKind = new Map(existingOrgRoles.filter((r) => r.kind).map((r) => [r.kind, r]));

    for (const kind of DEFAULT_KINDS) {
        const roleId = defaultRoleDocId(orgId, kind);
        const existing = existingOrgRoles.find((r) => r.id === roleId) ?? existingByKind.get(kind);

        if (existing) {
            plan.set(kind, {roleId: existing.id, permissions: existing.permissions, source: 'existing'});
            continue;
        }

        // Prefer the legacy global doc's permissions (preserve current config),
        // fall back to the shipped catalog defaults.
        const legacy = legacyGlobalById.get(kind);
        const permissions = legacy?.permissions?.length ? legacy.permissions : CATALOG_DEFAULTS[kind];

        if (APPLY) {
            batchWrites.push({
                type: 'set',
                doc: db.collection('roles').doc(roleId),
                data: {
                    name: DEFAULT_LABELS[kind],
                    description: DEFAULT_DESCRIPTIONS[kind],
                    type: 'custom',
                    permissions,
                    organizationId: orgId,
                    kind,
                    createdBy: 'roles-refactor-migration',
                    updatedBy: 'roles-refactor-migration',
                    createdAt: new Date(),
                    updatedAt: new Date(),
                },
            });
        }
        plan.set(kind, {roleId, permissions, source: legacy ? `legacy #${kind} (copied permissions)` : 'catalog default'});
    }

    orgRolePlans.set(orgId, plan);
}

for (const [orgId, plan] of orgRolePlans) {
    for (const [kind, info] of plan) {
        if (info.source === 'existing') {
            console.log(`[org ${orgId}] ${kind}: OK (exists as ${info.roleId})`);
        } else {
            console.log(`[org ${orgId}] ${kind}: → ${info.roleId} (${info.source}, ${info.permissions.length} permissions)`);
        }
    }
}

// ── Phase 2: rebind users ──
const rebindPlans = []; // {userId, orgId, kind, oldRoleId, newRoleId}
const globalRefs = new Set(); // global role ids still referenced by user.roleId

for (const userDoc of users) {
    const orgId = userDoc.organizationId;
    if (typeof orgId !== 'string' || orgId.length === 0) {
        console.log(`[user ${userDoc.id}] SKIP — no organizationId (identity-only doc)`);
        continue;
    }

    const plan = orgRolePlans.get(orgId);
    if (!plan) {
        continue;
    }

    const kind = userDoc.role && DEFAULT_KINDS.includes(userDoc.role) ? userDoc.role : null;
    const newRoleId = kind ? plan.get(kind)?.roleId ?? null : null;

    // A roleId pointing at a legacy GLOBAL doc must be flagged before deletion.
    if (userDoc.roleId && legacyGlobalById.has(userDoc.roleId)) {
        globalRefs.add(userDoc.roleId);
    }

    // No rebind needed: already points at the org's default role (or is a
    // non-configurable level like venue_owner / super_admin with no roleId).
    if (userDoc.roleId === newRoleId) {
        continue;
    }

    if (roles.some((role) => role.id === userDoc.roleId && role.organizationId === orgId)) {
        continue;
    }

    if (!newRoleId) {
        if (userDoc.roleId) {
            console.log(`[user ${userDoc.id}] NOTE — roleId ${userDoc.roleId} kept (no default role for role=${userDoc.role ?? '(none)'})`);
        }
        continue;
    }

    rebindPlans.push({userId: userDoc.id, orgId, kind, oldRoleId: userDoc.roleId ?? null, newRoleId});

    if (APPLY) {
        const patch = {roleId: newRoleId, updatedAt: new Date()};
        // Keep only existing fields intact — explicit field update.
        batchWrites.push({type: 'update', doc: db.collection('users').doc(userDoc.id), data: patch});
    }
}

for (const r of rebindPlans) {
    console.log(`[user ${r.userId}] roleId: ${r.oldRoleId ?? '(none)'} → ${r.newRoleId} (${r.kind}, org ${r.orgId})`);
}

// ── Phase 3: global-doc cleanup (explicit opt-in, safety-checked) ──
if (DELETE_GLOBAL && APPLY) {
    if (globalRefs.size > 0) {
        console.error('\nABORT — global role docs are still referenced via user.roleId:');
        for (const id of globalRefs) {
            console.error(`  roles/${id}`);
        }
        console.error('Re-run after reassigning those users onto org roles (the app blocks deleting assigned roles).\n');
        process.exit(1);
    }

    for (const legacy of legacyGlobalRoles) {
        // Never delete while ANY user (in any org) has roleId pointing at it.
        batchWrites.push({type: 'delete', doc: db.collection('roles').doc(legacy.id)});
        console.log(`[cleanup] delete roles/${legacy.id}`);
    }
} else if (DELETE_GLOBAL && !globalRefs.size && legacyGlobalRoles.length > 0) {
    console.log('\n--delete-global given but no --apply — global docs would be deleted after these writes.');
}

// ── Phase 4: verification (independent of dry-run/apply) ──
if (APPLY) {
    console.log('\nCommitting writes…');
    let committed = 0;
    const CHUNK = 400; // batches of ≤500 writes
    for (let i = 0; i < batchWrites.length; i += CHUNK) {
        const batch = db.batch();
        for (const write of batchWrites.slice(i, i + CHUNK)) {
            if (write.type === 'set') {
                batch.set(write.doc, write.data);
            } else if (write.type === 'update') {
                batch.update(write.doc, write.data);
            } else {
                batch.delete(write.doc);
            }
        }
        await batch.commit();
        committed += Math.min(CHUNK, batchWrites.length - i);
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    console.log(`Committed ${committed} write(s).`);
} else if (batchWrites.length > 0) {
    console.log(`\n${batchWrites.length} write(s) pending — re-run with --apply to execute.`);
}

// ── Phase 5: independence report ──
const afterRoleSnap = await db.collection('roles').get();
const afterRoles = afterRoleSnap.docs.map((d) => ({id: d.id, ...d.data()}));
const nullOrgRoles = afterRoles.filter((r) => r.organizationId == null);
const orgRoleCounts = new Map();
for (const r of afterRoles) {
    if (r.organizationId != null) {
        orgRoleCounts.set(r.organizationId, (orgRoleCounts.get(r.organizationId) ?? 0) + 1);
    }
}
console.log('\n── Verification ──');
console.log(`Org-owned role docs: ${afterRoles.length - nullOrgRoles.length} across ${orgRoleCounts.size} organization(s).`);
console.log(`Role docs with organizationId == null: ${nullOrgRoles.length}${nullOrgRoles.length ? ' (shadowed by rules — unreadable to the app)' : ''}`);
for (const [orgId, count] of orgRoleCounts) {
    console.log(`  org ${orgId}: ${count} role(s)`);
}

if (!APPLY) {
    if (DELETE_GLOBAL) {
        console.log('\nNOTE: --delete-global requires --apply. Re-run with both flags to proceed with cleanup.');
    }
    console.log('\nDRY RUN COMPLETE — no data was modified.');
} else {
    console.log('\nMIGRATION COMPLETE.');
}
process.exit(0);