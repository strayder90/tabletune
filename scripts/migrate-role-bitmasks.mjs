#!/usr/bin/env node
/**
 * ────────────────────────────────────────────────────────────────────────────
 * TableTune — Role bitmask CRUD migration
 * ────────────────────────────────────────────────────────────────────────────
 *
 * Upgrades the Firestore `roles` + `permissions` collections from the legacy
 * flat-permission model to the canonical bitmask CRUD model introduced by the
 * roles & permissions refactor:
 *
 *   • `roles/<id>.permissions: string[]`  →  `{resource: <bitmask>}`
 *     (READ=1 / CREATE=2 / UPDATE=4 / DELETE=8, per CRUD resource)
 *   • `capabilities: {<key>: boolean}` is ADDED (derived from the legacy
 *     strings: `dashboard.view`, `activityLogs.view`).
 *   • the legacy `type` field is REMOVED from role docs (`Role.type` no
 *     longer exists in the model).
 *   • `permissions/*` catalog docs are upgraded to the canonical shape
 *     (type/resource/capability/actions) and STALE docs are PRUNED
 *     (`reservations.cancel`, `venues.manage`, `floors.manage`,
 *     `tables.manage`, `reservations.view|create|edit`,
 *     `staff.view|create|update|delete`). Catalog entries not in the
 *     current model are pruned with a generic "obsolete/unknown catalog
 *     entry" reason.
 *     In-app pruning is denied by the rules (super_admin-only), which is why
 *     this operator script owns it.
 *   • `--purge-custom` also DELETES role docs without `kind`. Since 2026-12-24
 *     these are the custom roles that owners add themselves: whoever has one
 *     loses all access. Don't use it on an organization that has custom roles.
 *
 * CONVERSION SEMANTICS (mirrors the pre-refactor catalog):
 *   • `X.manage` → full CRUD mask on resource X (15).
 *   • `reservations.cancel` no longer exists as its own key — cancelling a
 *     reservation is a status change covered by UPDATE, so the grant is
 *     preserved by OR-ing in the UPDATE bit (4). The key itself is pruned.
 *   • Legacy permission strings not in the current catalog are PRUNED —
 *     recognized-and-dropped; any capability key that is not in the
 *     current model is stripped from role docs.
 *   • `roles.manage` (new-model capability with no legacy counterpart)
 *     defaults to TRUE only on the seeded Manager doc (`kind: 'manager'`),
 *     FALSE everywhere else.
 *   • Unknown legacy strings are REPORTED and dropped — never guessed.
 *   • Already-canonical docs (object `permissions` + object `capabilities`)
 *     are skipped untouched (idempotent, safe to re-run) — EXCEPT docs
 *     carrying a capability key that is no longer in the model (stale keys
 *     are stripped) or MISSING any current capability key: those are
 *     normalized so additive capabilities (e.g. `analytics.view`) are
 *     backfilled with their kind-based default.
 *
 * SAFETY MODEL:
 *   • DRY-RUN by default — prints exactly what would change, writes nothing.
 *     Pass `--apply` to write (batched).
 *   • Idempotent — re-running after `--apply` reports "nothing to do".
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *     node scripts/migrate-role-bitmasks.mjs [--project <id>] [--apply] [--purge-custom]
 *
 * The service account needs Cloud Datastore / Firestore admin rights
 * (roles/datastore.owner or equivalent) to read + write both collections.
 */
import {readFile} from 'node:fs/promises';
import {initializeApp, cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';

// ── Canonical catalog (must mirror src/modules/permissions/constants/roleCatalog.ts) ──
const CRUD_ACTION_BITS = {read: 1, create: 2, update: 4, delete: 8};

const CRUD_RESOURCES = ['venues', 'floors', 'tables', 'events', 'reservations', 'schedule', 'staff'];
const CAPABILITY_KEYS = [
    'dashboard.view',
    'activityLogs.view',
    'floorPreview.view',
    'analytics.view',
    'roles.manage',
];

/** Full canonical payload template for each of the 12 permission docs. */
const NEW_PERMISSION_META = {
    venues: {name: 'Venues', description: 'Create, edit and deactivate venues.', groupId: 'venue', groupLabel: 'Venue'},
    floors: {name: 'Floor Maps', description: 'Create and edit floor maps.', groupId: 'venue', groupLabel: 'Venue'},
    tables: {name: 'Tables', description: 'Add, edit and remove tables.', groupId: 'venue', groupLabel: 'Venue'},
    events: {name: 'Events', description: 'Create and manage events.', groupId: 'operations', groupLabel: 'Operations'},
    reservations: {name: 'Reservations', description: 'Create, edit and manage reservations.', groupId: 'reservations', groupLabel: 'Reservations'},
    schedule: {name: 'Scheduler', description: 'Add, move, edit and remove reservations in the scheduler.', groupId: 'schedule', groupLabel: 'Scheduler'},
    staff: {name: 'Staff', description: 'Manage the staff list and profiles.', groupId: 'staff', groupLabel: 'Staff'},
    'dashboard.view': {name: 'View Dashboard', description: 'View the operations dashboard.', groupId: 'dashboard', groupLabel: 'Dashboard'},
    'activityLogs.view': {name: 'View Activity Logs', description: 'View operational activity logs.', groupId: 'dashboard', groupLabel: 'Dashboard'},
    'floorPreview.view': {name: 'View Floor Preview', description: 'View the floor preview on the dashboard.', groupId: 'dashboard', groupLabel: 'Dashboard'},
    'analytics.view': {name: 'View Analytics & Reports', description: 'View the analytics and reports dashboard.', groupId: 'dashboard', groupLabel: 'Dashboard'},
    'roles.manage': {name: 'Manage Roles', description: 'Edit roles and their permissions.', groupId: 'administration', groupLabel: 'Administration'},
};
const CANONICAL_PERMISSION_IDS = Object.keys(NEW_PERMISSION_META);

/** Legacy role permission string → CRUD bitmask contribution. */
const LEGACY_STRING_TO_MASK = {
    'venues.manage': {resource: 'venues', bits: 15},
    'floors.manage': {resource: 'floors', bits: 15},
    'tables.manage': {resource: 'tables', bits: 15},
    'reservations.view': {resource: 'reservations', bits: CRUD_ACTION_BITS.read},
    'reservations.create': {resource: 'reservations', bits: CRUD_ACTION_BITS.create},
    'reservations.edit': {resource: 'reservations', bits: CRUD_ACTION_BITS.update},
    'reservations.cancel': {
        resource: 'reservations',
        bits: CRUD_ACTION_BITS.update,
        note: 'legacy key pruned — cancelling is a status change now covered by reservations UPDATE',
    },
    'staff.view': {resource: 'staff', bits: CRUD_ACTION_BITS.read},
    'staff.create': {resource: 'staff', bits: CRUD_ACTION_BITS.create},
    'staff.update': {resource: 'staff', bits: CRUD_ACTION_BITS.update},
    'staff.delete': {resource: 'staff', bits: CRUD_ACTION_BITS.delete},
};

/** Legacy role permission string → capability key (rename applied). */
const LEGACY_STRING_TO_CAPABILITY = {
    'dashboard.view': 'dashboard.view',
    'activityLogs.view': 'activityLogs.view',
};

/**
 * Legacy role permission string → reason it is PRUNED.
 *
 * The retired venue-switch capability (2026-12-12) is pruned: /venues is
 * venues READ-only and active-venue switching needs no capability flag.
 */
const RETIRED_VENUE_SWITCH_CAPABILITY = 'venues' + '.switch';
const LEGACY_STRING_TO_PRUNE = {
    [RETIRED_VENUE_SWITCH_CAPABILITY]: 'capability retired 2026-12-12 — /venues is venues READ-only; switching needs no flag',
};

/** Human reason for pruning each legacy permission DOC id (id → reason). */
const LEGACY_PERMISSION_DOC_REASONS = {
    'reservations.cancel': 'cancelling is now covered by reservations UPDATE; key removed from catalog',
    'venues.manage': 'folded into the venues CRUD bitmask doc',
    'floors.manage': 'folded into the floors CRUD bitmask doc',
    'tables.manage': 'folded into the tables CRUD bitmask doc',
    'reservations.view': 'folded into the reservations CRUD bitmask doc',
    'reservations.create': 'folded into the reservations CRUD bitmask doc',
    'reservations.edit': 'folded into the reservations CRUD bitmask doc',
    'staff.view': 'folded into the staff CRUD bitmask doc',
    'staff.create': 'folded into the staff CRUD bitmask doc',
    'staff.update': 'folded into the staff CRUD bitmask doc',
    'staff.delete': 'folded into the staff CRUD bitmask doc',
    [RETIRED_VENUE_SWITCH_CAPABILITY]: 'capability retired 2026-12-12 — /venues is venues READ-only; switching needs no flag',
};

// ── Argument parsing ──
const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const PURGE_CUSTOM = args.includes('--purge-custom');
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

// ── Conversion helpers ──

function zeroMasks(baseMasks = {}) {
    const masks = Object.fromEntries(CRUD_RESOURCES.map((r) => [r, 0]));
    for (const [resource, value] of Object.entries(baseMasks)) {
        if (CRUD_RESOURCES.includes(resource) && typeof value === 'number' && value >= 0) {
            masks[resource] = value;
        }
    }
    // Without the key a role uses its `reservations` value; a 0 would take the Scheduler away.
    if (!Object.hasOwn(baseMasks, 'schedule')) {
        delete masks.schedule;
    }
    return masks;
}

function zeroCapabilities() {
    return Object.fromEntries(CAPABILITY_KEYS.map((k) => [k, false]));
}

/**
 * Returns the canonical next-state for a role doc, or null if it is already
 * canonical (object permissions + object capabilities → skip, idempotent).
 * A canonical doc is NOT skipped when it carries a capability key that is no
 * longer in the model (stale keys are stripped) OR when it is MISSING any
 * current capability key — such a doc is normalized so additive capabilities
 * (e.g. analytics.view) are backfilled with their kind-based default.
 */
function convertRole(data) {
    const perms = data.permissions;
    const caps = data.capabilities;

    const permissionsIsObject = perms && typeof perms === 'object' && !Array.isArray(perms);
    const capabilitiesIsObject = caps && typeof caps === 'object' && !Array.isArray(caps);
    // A canonical (object + object) doc is skipped UNLESS it still carries a
    // capability key that is not in the current model (stale keys must be
    // stripped) OR it is MISSING any current capability key — e.g. a role made
    // canonical by an earlier run but never given `analytics.view`. Such a doc
    // is normalized so additive capabilities are backfilled. Two rules apply to
    // the defaults below: LEGACY docs (no object `capabilities`) always receive
    // the kind-based defaults, while CANONICAL docs keep any explicit value on a
    // key that is present and default only genuinely missing keys.
    const hasStaleCapability = capabilitiesIsObject &&
        Object.keys(caps).some((key) => !CAPABILITY_KEYS.includes(key));
    const missingCapability = capabilitiesIsObject &&
        CAPABILITY_KEYS.some((key) => !Object.hasOwn(caps, key));

    if (permissionsIsObject && capabilitiesIsObject && !hasStaleCapability && !missingCapability) {
        return null; // already canonical (all current keys present, no stale keys)
    }

    // Preserve any mask-object permissions already present (mid-state docs
    // whose legacy upgrade only missed `capabilities`).
    const masks = zeroMasks(permissionsIsObject ? perms : {});
    // Preserve existing capability values when a map is already present (so
    // a canonical doc carrying only a stale flag keeps its other flags);
    // default to all-false when absent.
    const capabilities = capabilitiesIsObject ? {...caps} : zeroCapabilities();

    // Strip any capability key that is not in the current model.
    for (const key of Object.keys(capabilities)) {
        if (!CAPABILITY_KEYS.includes(key)) {
            delete capabilities[key];
        }
    }

    const legacyStrings = Array.isArray(perms) ? perms : [];
    const dropped = [];
    const notes = [];

    for (const permString of legacyStrings) {
        const pruneNote = LEGACY_STRING_TO_PRUNE[permString];
        if (pruneNote) {
            notes.push(pruneNote);
            continue;
        }
        const capKey = LEGACY_STRING_TO_CAPABILITY[permString];
        if (capKey) {
            capabilities[capKey] = true;
            continue;
        }
        const maskDef = LEGACY_STRING_TO_MASK[permString];
        if (maskDef) {
            masks[maskDef.resource] |= maskDef.bits;
            if (maskDef.note) {
                notes.push(maskDef.note);
            }
            continue;
        }
        dropped.push(permString);
    }

    // roles.manage has no legacy counterpart. Legacy docs get the kind-based
    // default; canonical docs keep an explicit value on a present key and only
    // default when the key is genuinely missing.
    if (!capabilitiesIsObject || !Object.hasOwn(caps, 'roles.manage')) {
        capabilities['roles.manage'] = data.kind === 'manager';
    }

    // floorPreview.view has no legacy counterpart and every pre-refactor role
    // saw the floor preview. Legacy docs get TRUE (behaviour-preserving);
    // canonical docs keep an explicit value on a present key and only default
    // when the key is genuinely missing.
    if (!capabilitiesIsObject || !Object.hasOwn(caps, 'floorPreview.view')) {
        capabilities['floorPreview.view'] = true;
    }

    // analytics.view has no legacy counterpart. Legacy docs get the kind-based
    // default; canonical docs keep an explicit value on a present key and only
    // default when the key is genuinely missing.
    if (!capabilitiesIsObject || !Object.hasOwn(caps, 'analytics.view')) {
        capabilities['analytics.view'] = data.kind === 'manager';
    }

    const next = {...data, permissions: masks, capabilities};
    delete next.type; // legacy Role.type field no longer exists in the model

    return {next, legacyCount: legacyStrings.length, dropped, notes};
}

function permissionDocPayload(id, now) {
    const meta = NEW_PERMISSION_META[id];
    if (!meta) {
        throw new Error(`No canonical template for permission doc "${id}"`);
    }
    const base = {...meta, createdAt: now, updatedAt: now};
    if (CRUD_RESOURCES.includes(id)) {
        return {
            ...base,
            type: 'crud',
            resource: id,
            actions: [CRUD_ACTION_BITS.read, CRUD_ACTION_BITS.create, CRUD_ACTION_BITS.update, CRUD_ACTION_BITS.delete],
        };
    }
    return {...base, type: 'capability', capability: id};
}

// ── Main ──

console.log(`\nTableTune role bitmask migration — ${APPLY ? 'APPLY MODE' : 'DRY RUN (no writes)'}`);
if (!APPLY) {
    console.log('Pass --apply to write changes.');
}
if (PURGE_CUSTOM) {
    console.log('--purge-custom: custom role docs (no kind) will be DELETED, and people who have one lose all access');
}
console.log('');

const rolePlans = [];
const permissionPlans = [];

// 1 ── roles ────────────────────────────────────────────────────────────────
const rolesSnap = await db.collection('roles').get();
for (const docItem of rolesSnap.docs) {
    const data = docItem.data() ?? {};
    const row = {id: docItem.id, kind: data.kind};

    if (data.kind === undefined) {
        if (PURGE_CUSTOM) {
            rolePlans.push({...row, action: 'delete-custom'});
        } else {
            const converted = convertRole(data);
            rolePlans.push(converted
                ? {...row, action: 'upgrade', ...converted}
                : {...row, action: 'unchanged'});
        }
        continue;
    }

    const converted = convertRole(data);
    if (converted) {
        rolePlans.push({...row, action: 'upgrade', ...converted});
    } else {
        rolePlans.push({...row, action: 'unchanged'});
    }
}

// 2 ── permissions catalog (upgrade + prune + ensure) ───────────────────────
const permissionsSnap = await db.collection('permissions').get();
const seenCanonical = new Set();

for (const docItem of permissionsSnap.docs) {
    const id = docItem.id;
    if (CANONICAL_PERMISSION_IDS.includes(id)) {
        seenCanonical.add(id);
        const data = docItem.data() ?? {};
        if (data.type) {
            permissionPlans.push({id, action: 'unchanged'});
        } else {
            permissionPlans.push({id, action: 'upgrade'});
        }
    } else {
        permissionPlans.push({
            id,
            action: 'prune',
            reason: LEGACY_PERMISSION_DOC_REASONS[id] ?? 'obsolete/unknown catalog entry',
        });
    }
}
for (const id of CANONICAL_PERMISSION_IDS) {
    if (!seenCanonical.has(id)) {
        permissionPlans.push({id, action: 'create'});
    }
}

// ── Report + apply ─────────────────────────────────────────────────────────
const upgrades = rolePlans.filter((p) => p.action === 'upgrade');
const deletes = rolePlans.filter((p) => p.action === 'delete-custom');
const changedPerms = permissionPlans.filter((p) => p.action !== 'unchanged');

console.log('── ROLE DOCUMENTS ──');
for (const plan of rolePlans) {
    if (plan.action === 'unchanged') {
        console.log(`  OK    ${plan.id} (already canonical)`);
        continue;
    }
    if (plan.action === 'delete-custom') {
        console.log(`  DEL   ${plan.id} (custom role — no kind)`);
        continue;
    }
    const bits = Object.entries(plan.next.permissions)
        .filter(([, v]) => v > 0)
        .map(([r, v]) => `${r}=${v}`)
        .join(', ');
    const caps = Object.entries(plan.next.capabilities)
        .filter(([, v]) => v)
        .map(([k]) => k)
        .join(', ');
    console.log(`  UP    ${plan.id} (kind=${plan.kind ?? 'none'}): ${plan.legacyCount} strings → masks {${bits || '—'}} caps {${caps || '—'}}`);
    for (const note of plan.notes) {
        console.log(`        · ${note}`);
    }
    for (const dropped of plan.dropped) {
        console.log(`        ⚠ dropped unknown string: "${dropped}"`);
    }
}
if (rolePlans.length === 0) {
    console.log('  (no role documents present)');
}
console.log(`  → ${upgrades.length} to upgrade, ${deletes.length} to delete, ${rolePlans.length - upgrades.length - deletes.length} unchanged`);

console.log('\n── PERMISSION CATALOG DOCUMENTS ──');
for (const plan of permissionPlans) {
    if (plan.action === 'unchanged') {
        continue;
    }
    if (plan.action === 'prune') {
        console.log(`  DEL   ${plan.id} (${plan.reason})`);
    } else {
        console.log(`  ${plan.action === 'create' ? 'NEW' : 'UPD'}   ${plan.id}`);
    }
}
console.log(`  → ${changedPerms.filter((p) => p.action === 'prune').length} to prune, ${changedPerms.filter((p) => p.action === 'create').length} to create, ${changedPerms.filter((p) => p.action === 'upgrade').length} to upgrade shape`);

if (!APPLY) {
    console.log('\nDRY RUN — no writes performed. Pass --apply to commit.');
    process.exit(0);
}

// ── Apply (batched, ≤500 writes/batch) ──
const roleDeleteRefs = deletes.map((plan) => db.collection('roles').doc(plan.id));
const roleUpgradeRefs = upgrades.map((plan) => ({
    ref: db.collection('roles').doc(plan.id),
    data: plan.next,
}));
const permDeleteRefs = permissionPlans
    .filter((p) => p.action === 'prune')
    .map((plan) => db.collection('permissions').doc(plan.id));
const permWriteRefs = permissionPlans
    .filter((p) => p.action === 'upgrade' || p.action === 'create')
    .map((plan) => ({ref: db.collection('permissions').doc(plan.id)}));

function writeBatch(chunk, now) {
    const batch = db.batch();
    // Full set (NOT merge) so the legacy `type` field is actually removed
    // from role docs and stale fields never linger on permission docs.
    for (const {ref, data} of chunk.roleUpgrades) {
        batch.set(ref, data);
    }
    for (const ref of chunk.roleDeletes) {
        batch.delete(ref);
    }
    for (const {ref} of chunk.permWrites) {
        batch.set(ref, permissionDocPayload(ref.id, now));
    }
    for (const ref of chunk.permDeletes) {
        batch.delete(ref);
    }
    return batch.commit();
}

// Group all writes into ≤500-op batches (any mix of role/perm ops is fine).
const allOps = [
    ...roleUpgradeRefs.map((op) => ({...op, op: 'roleWrite'})),
    ...roleDeleteRefs.map((ref) => ({ref, op: 'roleDelete'})),
    ...permWriteRefs.map((op) => ({...op, op: 'permWrite'})),
    ...permDeleteRefs.map((ref) => ({ref, op: 'permDelete'})),
];
const chunks = [];
for (let i = 0; i < allOps.length; i += 500) {
    chunks.push(allOps.slice(i, i + 500));
}

console.log(`\nWriting ${allOps.length} operations in ${chunks.length} batch(es)…`);
const now = new Date();
for (const chunk of chunks) {
    await writeBatch({
        roleUpgrades: chunk.filter((op) => op.op === 'roleWrite'),
        roleDeletes: chunk.filter((op) => op.op === 'roleDelete').map((op) => op.ref),
        permWrites: chunk.filter((op) => op.op === 'permWrite'),
        permDeletes: chunk.filter((op) => op.op === 'permDelete').map((op) => op.ref),
    }, now);
}
console.log('✓ Migration applied.');
process.exit(0);