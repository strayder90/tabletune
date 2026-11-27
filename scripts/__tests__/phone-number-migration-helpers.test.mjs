import assert from 'node:assert/strict';
import {generateKeyPairSync} from 'node:crypto';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {describe, test} from 'node:test';
import {pathToFileURL} from 'node:url';

import {deleteApp, getApps} from 'firebase-admin/app';

import {
    BATCH_PAUSE_MS,
    BATCH_SIZE,
    commitPlans,
    isMainModule,
    isNonBlankString,
    isValidContactNumber,
    openAdminFirestore,
    parseMigrationArgs,
    planGuestProfileDocument,
    planUserDocument,
    runCli,
    runPhoneNumberMigration,
    summarizeVerification,
} from '#phone-number-migration';

function snapshot(id, data) {
    return {id, data: () => ({...data})};
}

function createDb(initialDocs, expectedCollection = 'guestProfiles') {
    const docs = initialDocs.map(({id, data}) => ({id, data: {...data}}));
    const commits = [];
    let reads = 0;
    let batches = 0;

    const collection = {
        get: async () => {
            reads += 1;

            return {docs: docs.map((doc) => snapshot(doc.id, doc.data))};
        },
        doc: (id) => ({id}),
    };

    return {
        docs,
        commits,
        get reads() {
            return reads;
        },
        get batches() {
            return batches;
        },
        collection(name) {
            assert.equal(name, expectedCollection);

            return collection;
        },
        batch() {
            batches += 1;
            const writes = [];

            return {
                update(ref, data) {
                    writes.push({id: ref.id, data});
                },
                async commit() {
                    commits.push([...writes]);

                    for (const write of writes) {
                        let stored = docs.find((doc) => doc.id === write.id);

                        if (!stored) {
                            stored = {id: write.id, data: {}};
                            docs.push(stored);
                        }

                        for (const [key, value] of Object.entries(write.data)) {
                            if (value?.constructor?.name === 'DeleteTransform') {
                                delete stored.data[key];
                            } else {
                                stored.data[key] = value;
                            }
                        }
                    }
                },
            };
        },
    };
}

function createLogs() {
    const lines = [];

    return {lines, log: (line) => lines.push(line)};
}

const guestConfig = {
    label: 'Guest test migration',
    collectionName: 'guestProfiles',
    planDocument: planGuestProfileDocument,
};

describe('parseMigrationArgs', () => {
    test('given no flags, when parsed, then dry run with no project', () => {
        assert.deepEqual(parseMigrationArgs([]), {apply: false, projectId: null});
    });

    test('given --apply and --project, when parsed, then both are returned', () => {
        assert.deepEqual(parseMigrationArgs(['--project', 'demo-tabletune', '--apply']), {
            apply: true,
            projectId: 'demo-tabletune',
        });
    });

    test('given --project without a value, when parsed, then it throws a usage error', () => {
        assert.throws(() => parseMigrationArgs(['--project', '--apply']), /--project requires a project id\. Usage:/);
    });

    test('given an unknown flag beside --apply, when parsed, then it throws instead of silently defaulting the project', () => {
        assert.throws(
            () => parseMigrationArgs(['--projct', 'prod-x', '--apply']),
            /Unknown argument "--projct"\. Usage: \[--project <id>\] \[--apply\]/
        );
    });

    test('given a bare positional token, when parsed, then it throws a usage error', () => {
        assert.throws(() => parseMigrationArgs(['prod-x']), /Unknown argument "prod-x"/);
    });

    test('given a repeated --project, when parsed, then it throws instead of retargeting the last project', () => {
        assert.throws(
            () => parseMigrationArgs(['--project', 'prod-a', '--project', 'prod-b', '--apply']),
            /--project specified more than once\. Usage: \[--project <id>\] \[--apply\]/
        );
    });

    test('given a repeated --apply, when parsed, then it throws a usage error', () => {
        assert.throws(() => parseMigrationArgs(['--apply', '--apply']), /--apply specified more than once\. Usage:/);
    });
});

describe('argument and value helpers', () => {
    test('isMainModule matches only the active entry point', () => {
        const entryUrl = pathToFileURL(resolve(process.argv[1])).href;

        assert.equal(isMainModule(entryUrl), true);
        assert.equal(isMainModule('file:///does-not-exist.mjs'), false);
        assert.equal(isMainModule(null), false);
    });

    test('isNonBlankString rejects non-strings and whitespace', () => {
        assert.equal(isNonBlankString(' +1 '), true);
        assert.equal(isNonBlankString('   '), false);
        assert.equal(isNonBlankString(123), false);
        assert.equal(isNonBlankString(null), false);
    });

    test('isValidContactNumber accepts the documented contact shape and boundaries', () => {
        assert.equal(isValidContactNumber('+1 (555) 123-4567'), true);
        assert.equal(isValidContactNumber('1234567'), true);
        assert.equal(isValidContactNumber('123456789012345'), true);
    });

    test('isValidContactNumber rejects letters and out-of-range digit spans', () => {
        assert.equal(isValidContactNumber('call me'), false);
        assert.equal(isValidContactNumber('123456'), false);
        assert.equal(isValidContactNumber('1234567890123456'), false);
        assert.equal(isValidContactNumber(''), false);
    });
});

describe('document planners', () => {
    test('given a canonical guest number and legacy field, when planned, then canonical wins and legacy is deleted', () => {
        const plan = planGuestProfileDocument(snapshot('g1', {
            phoneNumber: '+1 111 111 1111',
            phone: '+2 222 222 2222',
        }));

        assert.equal(plan.decision, 'KEEP_CANONICAL');
        assert.deepEqual(plan.change, {});
        assert.equal(plan.deleteLegacy, true);
        assert.equal(plan.canonicalPreserved, true);
        assert.equal(plan.needsWrite, true);
    });

    test('given an already canonical guest with no legacy field, when planned, then it is skipped', () => {
        const plan = planGuestProfileDocument(snapshot('g2', {phoneNumber: '+1111111'}));

        assert.equal(plan.decision, 'SKIP');
        assert.equal(plan.needsWrite, false);
        assert.equal(plan.skipped ?? false, false);
    });

    test('given a blank canonical guest and usable legacy, when planned, then legacy is backfilled', () => {
        const plan = planGuestProfileDocument(snapshot('g3', {phoneNumber: '   ', phone: '  +1 555 0100  '}));

        assert.equal(plan.decision, 'BACKFILL_FROM_LEGACY');
        assert.deepEqual(plan.change, {phoneNumber: '+1 555 0100'});
        assert.equal(plan.deleteLegacy, true);
    });

    test('given missing canonical guest and no usable legacy, when planned, then it normalizes to null', () => {
        const plan = planGuestProfileDocument(snapshot('g4', {}));

        assert.equal(plan.decision, 'NORMALIZE_TO_NULL');
        assert.deepEqual(plan.change, {phoneNumber: null});
    });

    test('given a blank legacy guest string, when planned, then it normalizes to null and deletes the legacy field', () => {
        const plan = planGuestProfileDocument(snapshot('g-blank', {phone: '   '}));

        assert.equal(plan.decision, 'NORMALIZE_TO_NULL');
        assert.equal(plan.legacyAnomaly, false);
        assert.deepEqual(plan.change, {phoneNumber: null});
        assert.equal(plan.deleteLegacy, true);
    });

    test('given non-string guest phone values, when planned, then they are anomalies normalized to null', () => {
        const canonicalAnomaly = planGuestProfileDocument(snapshot('g5', {phoneNumber: 12345}));
        const legacyAnomaly = planGuestProfileDocument(snapshot('g6', {phone: {value: '1234567'}}));

        assert.equal(canonicalAnomaly.decision, 'NORMALIZE_TO_NULL');
        assert.equal(canonicalAnomaly.anomaly, true);
        assert.deepEqual(canonicalAnomaly.change, {phoneNumber: null});
        assert.equal(legacyAnomaly.legacyAnomaly, true);
        assert.deepEqual(legacyAnomaly.change, {phoneNumber: null});
    });

    test('given an invalid legacy user number, when planned, then it normalizes to null', () => {
        const plan = planUserDocument(snapshot('u1', {phoneNumber: '', phone: 'call me'}));

        assert.equal(plan.decision, 'NORMALIZE_TO_NULL');
        assert.deepEqual(plan.change, {phoneNumber: null});
        assert.equal(plan.deleteLegacy, true);
    });

    test('given a valid legacy user number, when planned, then it backfills the trimmed value', () => {
        const plan = planUserDocument(snapshot('u2', {phone: ' +1 (555) 123-4567 '}));

        assert.equal(plan.decision, 'BACKFILL_FROM_LEGACY');
        assert.deepEqual(plan.change, {phoneNumber: '+1 (555) 123-4567'});
    });

    test('given a canonical user number and legacy field, when planned, then canonical wins', () => {
        const plan = planUserDocument(snapshot('u3', {phoneNumber: '+15550100', phone: '1234567'}));

        assert.equal(plan.decision, 'KEEP_CANONICAL');
        assert.deepEqual(plan.change, {});
        assert.equal(plan.deleteLegacy, true);
    });

    test('given a null canonical user number with no legacy field, when planned, then it is skipped', () => {
        const plan = planUserDocument(snapshot('u4', {phoneNumber: null}));

        assert.equal(plan.decision, 'SKIP');
        assert.equal(plan.needsWrite, false);
    });
});

describe('summarizeVerification', () => {
    test('given mixed documents, when summarized, then counts are separated by phoneNumber type', () => {
        const result = summarizeVerification([
            snapshot('a', {phone: '+1', phoneNumber: '+1'}),
            snapshot('b', {phoneNumber: null}),
            snapshot('c', {phone: ''}),
        ]);

        assert.deepEqual(result, {
            legacyFieldRemaining: 2,
            phoneNumberString: 1,
            phoneNumberNull: 1,
            other: 1,
        });
    });
});

describe('commitPlans', () => {
    test('given more than 400 plans, when committed, then batches are chunked with one pause', async () => {
        const plans = Array.from({length: 401}, (_, index) => ({
            id: `doc-${index}`,
            change: {phoneNumber: null},
            deleteLegacy: false,
        }));
        const db = createDb([]);
        const logs = createLogs();
        const sleeps = [];

        const committed = await commitPlans({
            db,
            collectionName: 'guestProfiles',
            plans,
            log: logs.log,
            sleep: async (ms) => sleeps.push(ms),
        });

        assert.equal(committed, 401);
        assert.equal(db.batches, 2);
        assert.deepEqual(db.commits.map((batch) => batch.length), [400, 1]);
        assert.deepEqual(sleeps, [BATCH_PAUSE_MS]);
        assert.equal(logs.lines.some((line) => line.includes('Committed batch of 400 document write(s).')), true);
    });

    test('given one batch, when committed, then no pause is needed', async () => {
        const db = createDb([]);
        const logs = createLogs();
        const sleeps = [];

        await commitPlans({
            db,
            collectionName: 'guestProfiles',
            plans: [{id: 'one', change: {phoneNumber: null}, deleteLegacy: false}],
            log: logs.log,
            sleep: async (ms) => sleeps.push(ms),
        });

        assert.deepEqual(sleeps, []);
    });
});

describe('runPhoneNumberMigration', () => {
    test('given dry-run mode, when run, then no writes occur and the exact closing line is logged', async () => {
        const db = createDb([{id: 'g1', data: {phoneNumber: '', phone: '+1 555 0100'}}]);
        const logs = createLogs();

        const result = await runPhoneNumberMigration({
            db,
            config: guestConfig,
            apply: false,
            log: logs.log,
        });

        assert.equal(db.commits.length, 0);
        assert.equal(result.counts.writesCommitted, 0);
        assert.equal(result.counts.backfilled, 1);
        assert.equal(result.counts.legacyFieldsDeleted, 1);
        assert.equal(logs.lines.at(-1), 'DRY RUN COMPLETE — no data was modified.');
        assert.equal(logs.lines.some((line) => line.includes('BACKFILL_FROM_LEGACY')), true);
    });

    test('given apply mode, when run, then writes commit and verification is read again', async () => {
        const db = createDb([
            {id: 'g1', data: {phoneNumber: '', phone: '+1 555 0100'}},
            {id: 'g2', data: {phoneNumber: '+2222222', phone: '+3333333'}},
            {id: 'g3', data: {}},
        ]);
        const logs = createLogs();

        const result = await runPhoneNumberMigration({
            db,
            config: guestConfig,
            apply: true,
            log: logs.log,
            sleep: async () => {},
        });

        assert.equal(result.counts.writesCommitted, 3);
        assert.equal(result.verification.legacyFieldRemaining, 0);
        assert.equal(result.verification.phoneNumberString, 2);
        assert.equal(result.verification.phoneNumberNull, 1);
        assert.equal(db.reads, 2);
    });

    test('given no pending writes, when run dry, then zero pending is logged', async () => {
        const db = createDb([{id: 'g1', data: {phoneNumber: null}}]);
        const logs = createLogs();

        await runPhoneNumberMigration({db, config: guestConfig, apply: false, log: logs.log});

        assert.equal(logs.lines.some((line) => line.includes('0 write(s) pending.')), true);
    });
});

describe('runCli', () => {
    test('given valid credentials and args, when run, then it returns success', async () => {
        const db = createDb([]);
        const logs = createLogs();
        const errors = [];

        const code = await runCli({
            config: guestConfig,
            argv: [],
            env: {GOOGLE_APPLICATION_CREDENTIALS: 'service-account.json'},
            log: logs.log,
            error: (line) => errors.push(line),
            openFirestore: async ({credentialsPath, projectId}) => {
                assert.equal(credentialsPath, 'service-account.json');
                assert.equal(projectId, null);

                return db;
            },
        });

        assert.equal(code, 0);
        assert.deepEqual(errors, []);
        assert.match(logs.lines[0], /^Migration configuration: collection=guestProfiles; mode=DRY RUN; project=\(from service-account credentials\); credentials=GOOGLE_APPLICATION_CREDENTIALS \(set\)$/);
        assert.equal(logs.lines.at(-1), 'DRY RUN COMPLETE — no data was modified.');
    });

    test('given an unknown flag, when run, then it returns failure without opening Firestore', async () => {
        const errors = [];
        let opened = false;

        const code = await runCli({
            config: guestConfig,
            argv: ['--projct', 'prod-x', '--apply'],
            env: {GOOGLE_APPLICATION_CREDENTIALS: 'service-account.json'},
            log: () => {},
            error: (line) => errors.push(line),
            openFirestore: async () => {
                opened = true;

                return createDb([]);
            },
        });

        assert.equal(code, 1);
        assert.equal(opened, false);
        assert.match(errors[0], /Unknown argument "--projct"/);
        assert.match(errors[0], /Usage:/);
    });

    test('given a repeated --project, when run, then it returns failure without opening Firestore', async () => {
        const errors = [];
        let opened = false;

        const code = await runCli({
            config: guestConfig,
            argv: ['--project', 'prod-a', '--project', 'prod-b', '--apply'],
            env: {GOOGLE_APPLICATION_CREDENTIALS: 'service-account.json'},
            log: () => {},
            error: (line) => errors.push(line),
            openFirestore: async () => {
                opened = true;

                return createDb([]);
            },
        });

        assert.equal(code, 1);
        assert.equal(opened, false);
        assert.match(errors[0], /--project specified more than once/);
        assert.match(errors[0], /Usage:/);
    });

    test('given explicit project and apply, when run, then configuration is logged before Firestore opens', async () => {
        const events = [];
        const errors = [];

        const code = await runCli({
            config: guestConfig,
            argv: ['--project', 'demo-tabletune', '--apply'],
            env: {GOOGLE_APPLICATION_CREDENTIALS: 'secret-service-account.json'},
            log: (line) => events.push(`log:${line}`),
            error: (line) => errors.push(line),
            openFirestore: async ({credentialsPath, projectId}) => {
                events.push('open');
                assert.equal(credentialsPath, 'secret-service-account.json');
                assert.equal(projectId, 'demo-tabletune');

                return createDb([]);
            },
        });

        assert.equal(code, 0);
        assert.deepEqual(errors, []);
        const configLine = events.find((event) => event.startsWith('log:Migration configuration:'));

        assert.ok(configLine);
        assert.match(configLine, /collection=guestProfiles/);
        assert.match(configLine, /mode=APPLY/);
        assert.match(configLine, /project=demo-tabletune/);
        assert.match(configLine, /credentials=GOOGLE_APPLICATION_CREDENTIALS \(set\)/);
        assert.equal(configLine.includes('secret-service-account.json'), false);
        assert.ok(events.indexOf(configLine) < events.indexOf('open'));
    });

    test('given missing credentials, when run, then it returns failure without opening Firestore', async () => {
        const errors = [];
        let opened = false;

        const code = await runCli({
            config: guestConfig,
            argv: [],
            env: {},
            log: () => {},
            error: (line) => errors.push(line),
            openFirestore: async () => {
                opened = true;

                return createDb([]);
            },
        });

        assert.equal(code, 1);
        assert.equal(opened, false);
        assert.match(errors[0], /GOOGLE_APPLICATION_CREDENTIALS/);
    });

    test('given invalid args, when run, then it returns failure', async () => {
        const errors = [];

        const code = await runCli({
            config: guestConfig,
            argv: ['--project'],
            env: {GOOGLE_APPLICATION_CREDENTIALS: 'service-account.json'},
            log: () => {},
            error: (line) => errors.push(line),
            openFirestore: async () => createDb([]),
        });

        assert.equal(code, 1);
        assert.match(errors[0], /project id/);
    });
});

describe('openAdminFirestore', () => {
    test('given a real throwaway service account, when opened, then credentials load and the explicit project is applied', async () => {
        const dir = await mkdtemp(join(tmpdir(), 'tabletune-migration-credentials-'));
        const {privateKey} = generateKeyPairSync('rsa', {
            modulusLength: 2048,
            privateKeyEncoding: {type: 'pkcs8', format: 'pem'},
        });
        const credentialsPath = join(dir, 'service-account.json');

        await writeFile(credentialsPath, JSON.stringify({
            type: 'service_account',
            project_id: 'demo-tabletune',
            client_email: 'migration@demo-tabletune.iam.gserviceaccount.com',
            private_key: privateKey,
            token_uri: 'https://oauth2.googleapis.com/token',
        }));

        try {
            const db = await openAdminFirestore({credentialsPath, projectId: 'demo-tabletune'});

            assert.equal(typeof db.collection, 'function');
            assert.equal(getApps()[0]?.options.projectId, 'demo-tabletune');
        } finally {
            for (const app of getApps()) {
                await deleteApp(app);
            }

            await rm(dir, {recursive: true, force: true});
        }
    });
});
