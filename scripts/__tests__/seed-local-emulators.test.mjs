import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const seed = fileURLToPath(new URL('../seed-local-emulators.mjs', import.meta.url));

test('seed refuses non-demo projects and nonlocal emulator endpoints', () => {
    const local = {
        GCLOUD_PROJECT: 'demo-tabletune',
        FIRESTORE_EMULATOR_HOST: 'emulators:8080',
        FIREBASE_AUTH_EMULATOR_HOST: 'emulators:9099',
    };

    for (const override of [
        {GCLOUD_PROJECT: 'live-project'},
        {FIRESTORE_EMULATOR_HOST: 'firestore.example.com:8080'},
        {FIREBASE_AUTH_EMULATOR_HOST: 'auth.example.com:9099'},
        {FIRESTORE_EMULATOR_HOST: ''},
        {FIREBASE_AUTH_EMULATOR_HOST: 'localhost:9099:extra'},
    ]) {
        const result = spawnSync(process.execPath, [seed], {
            env: {...process.env, ...local, ...override}, encoding: 'utf8',
        });
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /Seed requires demo-tabletune and local Auth\/Firestore emulators/);
    }
});
