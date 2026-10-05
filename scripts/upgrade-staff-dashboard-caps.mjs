#!/usr/bin/env node
/**
 * ────────────────────────────────────────────────────────────────────────────
 * TableTune — Staff `activityLogs.view` capability upgrade
 * ────────────────────────────────────────────────────────────────────────────
 *
 * One-shot operator upgrade for organizations whose Staff role was seeded by an
 * EARLIER build, where `capabilities['activityLogs.view']` was `false`. The
 * Phase 2 decision is that all three seeded roles (Manager / Hostess / Staff)
 * carry BOTH dashboard capabilities — the dashboard is a team member's landing
 * surface — so Staff gets the flag flipped to `true`.
 *
 * This mirrors `DEFAULT_ROLE_MASK_BY_KIND.staff` in
 * src/modules/permissions/constants/roleCatalog.ts. The companion script
 * scripts/backfill-org-default-roles.mjs only creates MISSING role docs, so it
 * can never upgrade an already-existing Staff role — hence this separate,
 * surgical, idempotent pass.
 *
 * SCOPE — deliberately minimal:
 *   • targets ONLY `roles/<orgId>:staff` (the deterministic org default id,
 *     mirrors `defaultRoleDocId` in backfill-org-default-roles.mjs);
 *   • writes ONLY `capabilities['activityLogs.view']` — the whole document is
 *     re-sent with `merge: true`, so `permissions`, every other capability,
 *     `name`, `description`, `kind`, `organizationId` and the audit stamps are
 *     preserved byte-for-byte. A Staff role customized by an operator keeps
 *     every one of those values.
 *   • never touches Manager / Hostess / custom roles, and never deletes.
 *
 * SAFETY MODEL (mirrors scripts/backfill-org-default-roles.mjs):
 *   • DRY-RUN by default — prints the per-org plan, writes nothing. Pass
 *     `--apply` to execute (batched ≤400 writes with a pause).
 *   • IDEMPOTENT — a Staff role whose `activityLogs.view` is already `true` is
 *     reported as `OK (already true)` and never rewritten, so re-running after
 *     `--apply` plans nothing.
 *
 * USAGE:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *     node scripts/upgrade-staff-dashboard-caps.mjs [--project <id>] [--apply]
 *
 * The service account needs Cloud Datastore / Firestore admin rights for the
 * target project (roles/datastore.owner or equivalent).
 */
import {readFile} from 'node:fs/promises';
import {initializeApp, cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';

/** Deterministic org default role doc id (mirrors `defaultRoleDocId`). */
function defaultRoleDocId(orgId, kind) {
    return `${orgId}:${kind}`;
}

/** The only role kind this script upgrades. */
const TARGET_KIND = 'staff';

/** The only capability this script writes. */
const TARGET_CAPABILITY = 'activityLogs.view';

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

console.log(`\nTableTune staff ${TARGET_CAPABILITY} upgrade — ${APPLY ? 'APPLY MODE' : 'DRY RUN (no writes)'}`);
if (!APPLY) {
    console.log('Pass --apply to write the planned capability flips.');
}
console.log('');

// ── Phase 0: load users → distinct organizations ──
const userSnap = await db.collection('users').get();
const users = userSnap.docs.map((d) => ({id: d.id, ...d.data()}));

const orgs = [...new Set(users.map((u) => u.organizationId).filter((o) => typeof o === 'string' && o.length > 0))];

console.log(`Loaded ${users.length} user(s) → ${orgs.length} organization(s) with at least one user.\n`);

if (orgs.length === 0) {
    console.log('No organizations to inspect. Nothing to do.');
    process.exit(0);
}

// ── Phase 1: plan per org ──
const rolesRef = db.collection('roles');
const batchWrites = [];
const perOrgSummary = new Map(); // orgId -> {upgraded, already, missing, malformed}

for (const orgId of orgs) {
    const summary = {upgraded: 0, already: 0, missing: 0, malformed: 0};
    perOrgSummary.set(orgId, summary);

    const roleId = defaultRoleDocId(orgId, TARGET_KIND);
    const existing = await rolesRef.doc(roleId).get();

    if (!existing.exists) {
        // Nothing to upgrade: the org default seed has not run yet (or never
        // will). backfill-org-default-roles.mjs owns creating this doc, and it
        // already writes activityLogs.view: true.
        console.log(`[org ${orgId}] ${TARGET_KIND}: SKIP (no roles/${roleId} — run backfill-org-default-roles.mjs)`);
        summary.missing += 1;
        continue;
    }

    const data = existing.data() ?? {};
    const capabilities = data.capabilities;

    if (capabilities == null || typeof capabilities !== 'object' || Array.isArray(capabilities)) {
        // A role doc without a capabilities map is malformed for this upgrade —
        // do NOT invent a whole map on an operator-customized doc.
        console.log(`[org ${orgId}] ${TARGET_KIND}: SKIP (roles/${roleId} has no capabilities map)`);
        summary.malformed += 1;
        continue;
    }

    if (capabilities[TARGET_CAPABILITY] === true) {
        console.log(`[org ${orgId}] ${TARGET_KIND}: OK (already true on roles/${roleId})`);
        summary.already += 1;
        continue;
    }

    if (APPLY) {
        // merge: true — ONLY this capability key is written. Every other field
        // on the document (permissions, other capabilities, audit stamps) is
        // left untouched.
        batchWrites.push({
            ref: rolesRef.doc(roleId),
            data: {capabilities: {[TARGET_CAPABILITY]: true}},
        });
    }
    summary.upgraded += 1;
    const previous = capabilities[TARGET_CAPABILITY];
    console.log(`[org ${orgId}] ${TARGET_KIND}: → SET roles/${roleId} capabilities.${TARGET_CAPABILITY} = true (was ${JSON.stringify(previous ?? null)})`);
}

// ── Phase 2: commit (batched ≤400 writes with a pause) ──
if (APPLY && batchWrites.length > 0) {
    console.log('\nCommitting writes…');
    let committed = 0;
    const CHUNK = 400;
    for (let i = 0; i < batchWrites.length; i += CHUNK) {
        const batch = db.batch();
        for (const write of batchWrites.slice(i, i + CHUNK)) {
            batch.set(write.ref, write.data, {merge: true});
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
for (const [orgId, {upgraded, already, missing, malformed}] of perOrgSummary) {
    console.log(`  org ${orgId}: ${upgraded} planned/upgraded, ${already} already true, ${missing} missing role doc, ${malformed} malformed`);
}

const afterSnap = await rolesRef.get();
let enabled = 0;
let stillDisabled = 0;
for (const doc of afterSnap.docs) {
    const data = doc.data() ?? {};
    if (data.kind !== TARGET_KIND || data.capabilities == null) {
        continue;
    }
    if (data.capabilities[TARGET_CAPABILITY] === true) {
        enabled += 1;
    } else {
        stillDisabled += 1;
    }
}
console.log('\n── Verification (current roles collection) ──');
console.log(`Staff roles with ${TARGET_CAPABILITY} = true: ${enabled} (still false/absent: ${stillDisabled})`);

if (!APPLY) {
    console.log('\nDRY RUN COMPLETE — no data was modified.');
} else {
    console.log('\nUPGRADE COMPLETE.');
}
process.exit(0);
