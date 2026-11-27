import assert from 'node:assert/strict';
import {describe, test} from 'node:test';

import {
    guestPhoneMigrationConfig,
    migrateGuestProfilesPhoneNumbers,
} from '#migrate-guest-phone-number';

function createDb(initialDocs) {
    const docs = initialDocs.map(({id, data}) => ({id, data: {...data}}));
    const commits = [];
    let batches = 0;

    const collection = {
        get: async () => ({docs: docs.map((doc) => ({id: doc.id, data: () => ({...doc.data})}))}),
        doc: (id) => ({id}),
    };

    return {
        docs,
        commits,
        get batches() {
            return batches;
        },
        collection(name) {
            assert.equal(name, 'guestProfiles');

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
                        const stored = docs.find((doc) => doc.id === write.id);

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

function capture() {
    const lines = [];

    return {lines, log: (line) => lines.push(line)};
}

const initialDocs = [
    {id: 'g-backfill', data: {phoneNumber: '  ', phone: ' +1 555 0100 '}},
    {id: 'g-keep', data: {phoneNumber: '+2222222', phone: '+3333333'}},
    {id: 'g-null', data: {}},
    {id: 'g-skip', data: {phoneNumber: null}},
];

describe('migrateGuestProfilesPhoneNumbers', () => {
    test('given the documented config, when imported, then it targets guestProfiles', () => {
        assert.equal(guestPhoneMigrationConfig.collectionName, 'guestProfiles');
        assert.equal(guestPhoneMigrationConfig.label, 'Guest profiles phone-number migration');
        assert.equal(typeof guestPhoneMigrationConfig.planDocument, 'function');
    });

    test('given dry-run mode, when run, then every decision is logged without writes', async () => {
        const db = createDb(initialDocs);
        const logs = capture();

        const result = await migrateGuestProfilesPhoneNumbers({db, apply: false, log: logs.log});

        assert.equal(db.commits.length, 0);
        assert.equal(result.counts.scanned, 4);
        assert.equal(result.counts.legacyFieldPresent, 2);
        assert.equal(result.counts.canonicalPreserved, 2);
        assert.equal(result.counts.backfilled, 1);
        assert.equal(result.counts.normalizedToNull, 1);
        assert.equal(result.counts.legacyFieldsDeleted, 2);
        assert.equal(result.counts.skipped, 1);
        assert.equal(result.counts.writesCommitted, 0);
        assert.equal(logs.lines.at(-1), 'DRY RUN COMPLETE — no data was modified.');
        assert.equal(logs.lines.some((line) => line.includes('[g-backfill] BACKFILL_FROM_LEGACY')), true);
        assert.equal(logs.lines.some((line) => line.includes('[g-keep] KEEP_CANONICAL')), true);
        assert.equal(logs.lines.some((line) => line.includes('[g-null] NORMALIZE_TO_NULL')), true);
        assert.equal(logs.lines.some((line) => line.includes('[g-skip] SKIP')), true);
    });

    test('given apply mode, when run, then the target shape is written and a second dry run is idle', async () => {
        const db = createDb(initialDocs);
        const logs = capture();

        const applied = await migrateGuestProfilesPhoneNumbers({
            db,
            apply: true,
            log: logs.log,
            sleep: async () => {},
        });

        assert.equal(applied.counts.writesCommitted, 3);
        assert.deepEqual(
            db.docs.map((doc) => ({id: doc.id, data: doc.data})),
            [
                {id: 'g-backfill', data: {phoneNumber: '+1 555 0100'}},
                {id: 'g-keep', data: {phoneNumber: '+2222222'}},
                {id: 'g-null', data: {phoneNumber: null}},
                {id: 'g-skip', data: {phoneNumber: null}},
            ]
        );
        assert.equal(applied.verification.legacyFieldRemaining, 0);
        assert.equal(applied.verification.phoneNumberString, 2);
        assert.equal(applied.verification.phoneNumberNull, 2);

        const secondLogs = capture();
        const second = await migrateGuestProfilesPhoneNumbers({db, apply: false, log: secondLogs.log});

        assert.equal(second.plans.length, 0);
        assert.equal(second.verification.legacyFieldRemaining, 0);
        assert.equal(secondLogs.lines.some((line) => line.includes('0 write(s) pending.')), true);
    });

    test('given more than one batch of documents, when applied, then writes are chunked at 400', async () => {
        const db = createDb(Array.from({length: 401}, (_, index) => ({
            id: `bulk-${index}`,
            data: {phone: '+1 555 0100'},
        })));
        const sleeps = [];

        const result = await migrateGuestProfilesPhoneNumbers({
            db,
            apply: true,
            log: () => {},
            sleep: async (ms) => sleeps.push(ms),
        });

        assert.equal(db.batches, 2);
        assert.deepEqual(db.commits.map((batch) => batch.length), [400, 1]);
        assert.deepEqual(sleeps, [250]);
        assert.equal(result.counts.writesCommitted, 401);
    });

    test('given a non-string legacy value, when planned, then it is counted as an anomaly and normalized to null', async () => {
        const db = createDb([{id: 'g-anomaly', data: {phone: 1234567}}]);
        const logs = capture();

        const result = await migrateGuestProfilesPhoneNumbers({db, apply: false, log: logs.log});

        assert.equal(result.counts.anomalies, 1);
        assert.equal(result.counts.normalizedToNull, 1);
        assert.equal(logs.lines.some((line) => line.includes('non-string phone value normalized to null')), true);
    });
});
