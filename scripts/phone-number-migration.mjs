#!/usr/bin/env node
/**
 * Shared operator plumbing for the phone-number rename migrations.
 *
 * The migration scripts stay thin CLI entry points; all planning, batching,
 * counting and verification lives here so both collections follow the same
 * dry-run-first, idempotent contract. This module is never imported by app code.
 */
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {initializeApp, cert} from 'firebase-admin/app';
import {FieldValue, getFirestore} from 'firebase-admin/firestore';

export const BATCH_SIZE = 400;
export const BATCH_PAUSE_MS = 250;
export const LEGACY_FIELD = 'phone';
export const CANONICAL_FIELD = 'phoneNumber';

const CONTACT_PATTERN = /^\+?[\d\s()-]+$/;
const MIN_CONTACT_DIGITS = 7;
const MAX_CONTACT_DIGITS = 15;

const MIGRATION_USAGE = 'Usage: [--project <id>] [--apply]';

export function parseMigrationArgs(argv) {
    let apply = false;
    let projectId = null;

    for (let index = 0; index < argv.length; index += 1) {
        const token = argv[index];

        if (token === '--apply') {
            if (apply) {
                throw new Error(`--apply specified more than once. ${MIGRATION_USAGE}`);
            }

            apply = true;
        } else if (token === '--project') {
            const value = argv[index + 1];

            if (projectId !== null) {
                throw new Error(`--project specified more than once. ${MIGRATION_USAGE}`);
            }

            if (!value || value.startsWith('--')) {
                throw new Error(`--project requires a project id. ${MIGRATION_USAGE}`);
            }

            projectId = value;
            index += 1;
        } else {
            throw new Error(`Unknown argument "${token}". ${MIGRATION_USAGE}`);
        }
    }

    return {apply, projectId};
}

export function isMainModule(moduleUrl) {
    const entry = process.argv[1];

    return Boolean(entry) && pathToFileURL(resolve(entry)).href === moduleUrl;
}

export function isNonBlankString(value) {
    return typeof value === 'string' && value.trim().length > 0;
}

export function isValidContactNumber(value) {
    if (!isNonBlankString(value)) {
        return false;
    }

    const trimmed = value.trim();
    const digitCount = trimmed.replace(/\D/g, '').length;

    return CONTACT_PATTERN.test(trimmed)
        && digitCount >= MIN_CONTACT_DIGITS
        && digitCount <= MAX_CONTACT_DIGITS;
}

function canonicalState(value) {
    if (value === undefined) {
        return {kind: 'absent'};
    }

    if (value === null) {
        return {kind: 'null'};
    }

    if (typeof value !== 'string') {
        return {kind: 'anomaly'};
    }

    return isNonBlankString(value) ? {kind: 'present', value} : {kind: 'blank'};
}

function legacyState(data) {
    if (!(LEGACY_FIELD in data)) {
        return {present: false, usable: false, anomaly: false};
    }

    const value = data[LEGACY_FIELD];

    if (typeof value !== 'string') {
        return {present: true, usable: false, anomaly: true};
    }

    if (!isNonBlankString(value)) {
        return {present: true, usable: false, anomaly: false};
    }

    return {present: true, usable: true, value: value.trim(), anomaly: false};
}

function buildPlan(snapshot, {decision, change = {}, reason, anomaly = false}) {
    const data = snapshot.data();
    const legacy = legacyState(data);
    const canonicalKind = canonicalState(data[CANONICAL_FIELD]).kind;
    const deleteLegacy = legacy.present;

    return {
        id: snapshot.id,
        decision,
        reason: deleteLegacy ? `${reason}; delete legacy ${LEGACY_FIELD}` : reason,
        hasLegacy: legacy.present,
        legacyAnomaly: legacy.anomaly,
        canonicalPreserved: decision === 'KEEP_CANONICAL'
            || (decision === 'SKIP' && (canonicalKind === 'present' || canonicalKind === 'null')),
        anomaly,
        change,
        deleteLegacy,
        needsWrite: deleteLegacy || Object.keys(change).length > 0,
    };
}

/**
 * Guest migration: canonical non-blank strings win; usable legacy values are
 * backfilled verbatim after trimming; everything else becomes `null`. Non-string
 * values are reported as anomalies and never coerced into contact strings.
 */
export function planGuestProfileDocument(snapshot) {
    const data = snapshot.data();
    const canonical = canonicalState(data[CANONICAL_FIELD]);
    const legacy = legacyState(data);
    const anomaly = canonical.kind === 'anomaly' || legacy.anomaly;

    if (canonical.kind === 'present') {
        return buildPlan(snapshot, {
            decision: legacy.present ? 'KEEP_CANONICAL' : 'SKIP',
            reason: 'keep canonical phoneNumber',
            anomaly,
        });
    }

    if (canonical.kind === 'null' && !legacy.usable) {
        return buildPlan(snapshot, {
            decision: 'SKIP',
            reason: 'keep canonical null',
            anomaly,
        });
    }

    if (legacy.usable) {
        return buildPlan(snapshot, {
            decision: 'BACKFILL_FROM_LEGACY',
            change: {phoneNumber: legacy.value},
            reason: 'backfill from legacy phone',
            anomaly,
        });
    }

    return buildPlan(snapshot, {
        decision: 'NORMALIZE_TO_NULL',
        change: {phoneNumber: null},
        reason: anomaly ? 'non-string phone value normalized to null' : 'normalize to null',
        anomaly,
    });
}

/**
 * User migration: only a valid legacy contact number may backfill an absent,
 * null or blank canonical value. An existing non-blank canonical value is kept.
 */
export function planUserDocument(snapshot) {
    const data = snapshot.data();
    const canonical = canonicalState(data[CANONICAL_FIELD]);
    const legacy = legacyState(data);
    const anomaly = canonical.kind === 'anomaly' || legacy.anomaly;

    if (canonical.kind === 'present') {
        return buildPlan(snapshot, {
            decision: legacy.present ? 'KEEP_CANONICAL' : 'SKIP',
            reason: 'keep canonical phoneNumber',
            anomaly,
        });
    }

    if (canonical.kind === 'null' && !(legacy.usable && isValidContactNumber(legacy.value))) {
        return buildPlan(snapshot, {
            decision: 'SKIP',
            reason: 'keep canonical null',
            anomaly,
        });
    }

    if (legacy.usable && isValidContactNumber(legacy.value)) {
        return buildPlan(snapshot, {
            decision: 'BACKFILL_FROM_LEGACY',
            change: {phoneNumber: legacy.value},
            reason: 'backfill valid legacy phone',
            anomaly,
        });
    }

    return buildPlan(snapshot, {
        decision: 'NORMALIZE_TO_NULL',
        change: {phoneNumber: null},
        reason: anomaly ? 'non-string phone value normalized to null' : 'normalize to null',
        anomaly,
    });
}

function createCounts() {
    return {
        scanned: 0,
        legacyFieldPresent: 0,
        canonicalPreserved: 0,
        backfilled: 0,
        normalizedToNull: 0,
        legacyFieldsDeleted: 0,
        skipped: 0,
        anomalies: 0,
        writesCommitted: 0,
    };
}

function countPlan(counts, plan) {
    counts.scanned += 1;

    if (plan.hasLegacy) {
        counts.legacyFieldPresent += 1;
    }

    if (plan.canonicalPreserved) {
        counts.canonicalPreserved += 1;
    }

    if (plan.decision === 'BACKFILL_FROM_LEGACY') {
        counts.backfilled += 1;
    }

    if (plan.decision === 'NORMALIZE_TO_NULL') {
        counts.normalizedToNull += 1;
    }

    if (plan.deleteLegacy) {
        counts.legacyFieldsDeleted += 1;
    }

    if (!plan.needsWrite) {
        counts.skipped += 1;
    }

    if (plan.anomaly || plan.legacyAnomaly) {
        counts.anomalies += 1;
    }
}

export function summarizeVerification(docs) {
    const verification = {legacyFieldRemaining: 0, phoneNumberString: 0, phoneNumberNull: 0, other: 0};

    for (const snapshot of docs) {
        const data = snapshot.data();

        if (LEGACY_FIELD in data) {
            verification.legacyFieldRemaining += 1;
        }

        if (typeof data[CANONICAL_FIELD] === 'string') {
            verification.phoneNumberString += 1;
        } else if (data[CANONICAL_FIELD] === null) {
            verification.phoneNumberNull += 1;
        } else {
            verification.other += 1;
        }
    }

    return verification;
}

function buildUpdate(plan) {
    const update = {...plan.change};

    if (plan.deleteLegacy) {
        update[LEGACY_FIELD] = FieldValue.delete();
    }

    return update;
}

export async function commitPlans({db, collectionName, plans, log, sleep, batchSize = BATCH_SIZE, pauseMs = BATCH_PAUSE_MS}) {
    let committed = 0;
    const collection = db.collection(collectionName);

    for (let index = 0; index < plans.length; index += batchSize) {
        const chunk = plans.slice(index, index + batchSize);
        const batch = db.batch();

        for (const plan of chunk) {
            batch.update(collection.doc(plan.id), buildUpdate(plan));
        }

        await batch.commit();
        committed += chunk.length;
        log(`Committed batch of ${chunk.length} document write(s).`);

        if (index + batchSize < plans.length) {
            await sleep(pauseMs);
        }
    }

    return committed;
}

export async function runPhoneNumberMigration({db, config, apply, log = console.log, sleep = (ms) => new Promise((done) => setTimeout(done, ms))}) {
    log(`\n${config.label} — ${apply ? 'APPLY MODE' : 'DRY RUN (no writes)'}`);

    const before = await db.collection(config.collectionName).get();
    const counts = createCounts();
    const plans = [];

    for (const snapshot of before.docs) {
        const plan = config.planDocument(snapshot);

        countPlan(counts, plan);
        log(`[${plan.id}] ${plan.decision}: ${plan.reason}`);

        if (plan.needsWrite) {
            plans.push(plan);
        }
    }

    if (apply) {
        counts.writesCommitted = await commitPlans({db, collectionName: config.collectionName, plans, log, sleep});
        log(`Committed ${counts.writesCommitted} document write(s).`);
    } else if (plans.length > 0) {
        log(`${plans.length} write(s) pending — re-run with --apply to execute.`);
    } else {
        log('0 write(s) pending.');
    }

    log('\n── Counts ──');
    for (const [name, value] of Object.entries(counts)) {
        log(`  ${name}: ${value}`);
    }

    const after = await db.collection(config.collectionName).get();
    const verification = summarizeVerification(after.docs);

    log('\n── Verification (current collection) ──');
    log(`  docs still carrying ${LEGACY_FIELD}: ${verification.legacyFieldRemaining}`);
    log(`  ${CANONICAL_FIELD} string: ${verification.phoneNumberString}`);
    log(`  ${CANONICAL_FIELD} null: ${verification.phoneNumberNull}`);
    log(`  ${CANONICAL_FIELD} other/missing: ${verification.other}`);

    if (!apply) {
        log('');
        log('DRY RUN COMPLETE — no data was modified.');
    } else {
        log(`\n${config.label} COMPLETE.`);
    }

    return {counts, plans, verification};
}

export async function openAdminFirestore({credentialsPath, projectId}) {
    const credentials = JSON.parse(await readFile(credentialsPath, 'utf8'));
    const app = initializeApp({
        credential: cert(credentials),
        ...(projectId ? {projectId} : {}),
    });

    return getFirestore(app);
}

export async function runCli({config, argv = process.argv.slice(2), env = process.env, log = console.log, error = console.error, openFirestore = openAdminFirestore}) {
    try {
        const {apply, projectId} = parseMigrationArgs(argv);

        log(`Migration configuration: collection=${config.collectionName}; mode=${apply ? 'APPLY' : 'DRY RUN'}; `
            + `project=${projectId ?? '(from service-account credentials)'}; `
            + `credentials=GOOGLE_APPLICATION_CREDENTIALS (${env.GOOGLE_APPLICATION_CREDENTIALS ? 'set' : 'missing'})`);

        if (!env.GOOGLE_APPLICATION_CREDENTIALS) {
            throw new Error('GOOGLE_APPLICATION_CREDENTIALS must point at a service-account JSON file.');
        }

        const db = await openFirestore({credentialsPath: env.GOOGLE_APPLICATION_CREDENTIALS, projectId});

        await runPhoneNumberMigration({db, config, apply, log});

        return 0;
    } catch (cause) {
        error(`ERROR: ${cause instanceof Error ? cause.message : String(cause)}`);

        return 1;
    }
}
