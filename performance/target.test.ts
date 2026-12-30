import {describe, expect, test} from 'vitest';

import {chooseTarget, confirmKey} from './target';

const emulators = {FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099'};
const cloud = {LOAD_PROJECT: 'tabletune-load-2027', LOAD_CONFIRM: 'tabletune-load-2027', LOAD_API_KEY: 'key'};

describe('the database of a load test', () => {
    test('is the local emulator unless somebody asks for the cloud', () => {
        expect(chooseTarget(emulators)).toMatchObject({projectId: 'demo-tabletune', isLocal: true});
        expect(() => chooseTarget({})).toThrow('No local emulators');
        expect(() => chooseTarget({...emulators, FIRESTORE_EMULATOR_HOST: 'firestore.googleapis.com:443'})).toThrow('No local emulators');
    });

    test.each(['tabletuneio', 'tabletuneio-load', 'tabletune-load-', 'my-tabletune-load-1', 'demo-tabletune'])('is never the project %s', (name) => {
        expect(() => chooseTarget({...cloud, LOAD_PROJECT: name, LOAD_CONFIRM: name})).toThrow('never in the one with live data');
    });

    test('is a project in the cloud only when its name was given twice, and nothing is left of the emulators', () => {
        expect(chooseTarget({...cloud, LOAD_MACHINE: '3'})).toEqual({projectId: 'tabletune-load-2027', apiKey: 'key', isLocal: false, machine: 3});
        expect(() => chooseTarget({...cloud, LOAD_CONFIRM: 'yes'})).toThrow('costs money');
        expect(() => chooseTarget({...cloud, ...emulators})).toThrow('not both');
        expect(() => chooseTarget({...cloud, LOAD_API_KEY: ''})).toThrow('LOAD_API_KEY');
        expect(() => chooseTarget({...cloud, LOAD_MACHINE: 'two'})).toThrow('LOAD_MACHINE');
    });

    test('is refused when the key belongs to another project, or to none', async () => {
        const answers = (status: number, ...authorizedDomains: string[]) => () => Promise.resolve(Response.json({authorizedDomains}, {status}));

        await expect(confirmKey(chooseTarget(cloud), answers(200, 'localhost', 'tabletune-load-2027.firebaseapp.com'))).resolves.toBeUndefined();
        await expect(confirmKey(chooseTarget(cloud), answers(200, 'localhost', 'tabletuneio.firebaseapp.com'))).rejects.toThrow('another project');
        await expect(confirmKey(chooseTarget(cloud), answers(400))).rejects.toThrow('does not accept');
        await expect(confirmKey(chooseTarget(emulators), () => Promise.reject(new Error('Nobody is asked')))).resolves.toBeUndefined();
    });
});
