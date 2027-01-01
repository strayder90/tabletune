import {afterEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError, InvalidInputError, READ_TIMEOUT_CODE, RefusedError, UNCONFIRMED_CODE} from '@/services/errors';
import {describePage, isUnsafeToRepeat, toAppError, toLoadError, toShownError} from '@utils/errors/appError';
import {CATALOG} from '@utils/errors/catalog';
import type {ErrorCode} from '@utils/errors/catalog';
import {OPERATIONS} from '@utils/errors/operations';
import type {Operation} from '@utils/errors/operations';

/** What Firebase really writes: a path, ids, a link with the name of the project. */
const SECRET = 'PERMISSION_DENIED at /databases/(default)/documents/guestProfiles/Xy7Ada see https://console.firebase.google.com/project/secret-project';

const fail = (code: string, message = SECRET) => new FirestoreServiceError(code, message);

describe('which code an error gets', () => {
    test.each<[string, Operation, ErrorCode]>([
        ['permission-denied', 'save-event', 'TT-PERM-001'],
        ['unauthenticated', 'save-event', 'TT-AUTH-002'],
        ['unavailable', 'load-tables', 'TT-NET-001'],
        [READ_TIMEOUT_CODE, 'load-tables', 'TT-NET-002'],
        ['aborted', 'save-event', 'TT-DB-001'],
        ['resource-exhausted', 'save-event', 'TT-DB-002'],
        ['missing-index', 'load-support', 'TT-DB-004'],
        ['failed-precondition', 'save-event', 'TT-DB-005'],
        ['reservation/table-conflict', 'create-reservation', 'TT-RES-001'],
        ['reservation/capacity', 'create-reservation', 'TT-RES-002'],
        ['role-in-use', 'delete-role', 'TT-PERM-002'],
        ['deletion/incomplete', 'delete-customer', 'TT-DEL-001'],
    ])('%s during %s', (cause, operation, code) => {
        expect(toAppError(fail(cause), operation).code).toBe(code);
    });

    test('is the same with and without the name of Firestore in front', () => {
        expect(toAppError(fail('firestore/permission-denied'))).toMatchObject({code: 'TT-PERM-001', cause: 'permission-denied'});
    });

    test('a missing document is called what it is where people work with it', () => {
        expect(toAppError(fail('not-found'), 'load-event').code).toBe('TT-EVT-001');
        expect(toAppError(fail('not-found'), 'check-in').code).toBe('TT-RES-003');
        expect(toAppError(fail('not-found'), 'save-venue').code).toBe('TT-DB-003');
    });

    test('nobody learns from a failed login whether the address has an account', () => {
        const answers = ['auth/user-not-found', 'auth/wrong-password', 'auth/invalid-credential']
            .map((code) => toAppError({code}, 'sign-in')).map(({code, title, message}) => ({code, title, message}));

        expect(answers[1]).toEqual(answers[0]);
        expect(answers[2]).toEqual(answers[0]);
    });

    test('a crashed page and a failed action have different words', () => {
        expect(toAppError(new TypeError('x is undefined'), 'open-page').code).toBe('TT-APP-003');
        expect(toAppError(new TypeError('x is undefined'), 'save-event').code).toBe('TT-APP-001');
    });
});

describe('whatever is thrown', () => {
    const hostile = {get code(): string { return 'constructor'; }, get message(): string { throw new Error('no'); }};

    test.each<[string, unknown]>([
        ['nothing', undefined], ['null', null], ['a text', SECRET], ['a number', 42], ['an empty object', {}], ['an error without words', new Error('')],
        ['a code that is no text', {code: 5}], ['a code nobody knows', fail('teapot')], ['the name of a built-in property', hostile],
    ])('%s becomes a readable error and never throws', (_, thrown) => {
        expect(toAppError(thrown, 'save-venue')).toMatchObject({code: 'TT-APP-001', cause: 'unknown', outcome: 'failed', title: OPERATIONS['save-venue'], message: CATALOG['TT-APP-001'].message});
    });

    test('words of Firebase are never shown, whatever the code', () => {
        for (const code of ['permission-denied', 'already-exists', 'not-found', 'internal', 'teapot', 'auth/internal-error']) {
            expect(JSON.stringify(toAppError(fail(code), 'save-event'))).not.toMatch(/guestProfiles|secret-project|Xy7Ada/);
        }
    });

    test('words the app itself wrote for people are kept', () => {
        expect(toAppError(new RefusedError('table/reserved', 'Table 4 has reservations.'), 'save-floor'))
            .toMatchObject({code: 'TT-TBL-001', message: 'Table 4 has reservations.'});
    });
});

describe('what is known about the work that failed', () => {
    test('a save without an answer may have worked, and something new must not be sent again', () => {
        const error = toAppError(fail(UNCONFIRMED_CODE), 'create-reservation');

        expect(error).toMatchObject({code: 'TT-NET-003', outcome: 'unknown', canRepeat: false, severity: 'warning'});
        expect(error.message).toMatch(/may already have been saved/);
        expect(isUnsafeToRepeat(error)).toBe(true);
    });

    test.each<[Operation, RegExp]>([['save-event', /Saving it again is safe/], ['change-password', /sign in with the new one first/], ['delete-event', /Deleting it again is safe/]])('%s can be repeated without harm', (operation, words) => {
        const error = toAppError(fail(UNCONFIRMED_CODE), operation);

        expect(error).toMatchObject({outcome: 'unknown', canRepeat: true});
        expect(error.message).toMatch(words);
        expect(isUnsafeToRepeat(error)).toBe(false);
    });

    test('approving a request makes new things too', () => {
        expect(toAppError(fail(UNCONFIRMED_CODE), 'approve-request').canRepeat).toBe(false);
    });

    test('a read that took too long has changed nothing', () => {
        expect(toAppError(fail(READ_TIMEOUT_CODE), 'load-dashboard')).toMatchObject({outcome: 'failed', canRepeat: true});
    });

    test.each(['deletion/incomplete', 'guest/not-saved'])('%s is neither done nor undone', (cause) => {
        expect(toAppError(fail(cause), 'delete-customer').outcome).toBe('partial');
    });
});

describe('the reference of an incident', () => {
    afterEach(() => vi.restoreAllMocks());

    test('stays the same for the same error, wherever it is shown, and differs for the next one', () => {
        const error = fail('unavailable');
        const first = toAppError(error, 'load-events');

        expect(first.reference).toMatch(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
        expect(toAppError(error, 'load-events')).toBe(first);
        expect(toAppError(error, 'open-page').reference).toBe(first.reference);
        expect(toAppError(fail('unavailable'), 'load-events').reference).not.toBe(first.reference);
    });

    test('remembers whether the device was offline', () => {
        vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

        expect(toAppError(fail('unavailable')).isOnline).toBe(false);
    });
});

test.each([
    ['/operations/reservations/aX93kd02Lm/edit', 'operations / reservations / edit'],
    ['/administration/customers/ada@example.com/details', 'administration / customers / details'],
    ['/', 'start'],
    ['/8812345678', 'start'],
])('the page %s is named without what identifies anybody', (pathname, name) => {
    expect(describePage(pathname)).toBe(name);
});

test('something that is not filled in right needs only its sentence, and no error is no error', () => {
    expect(toShownError(new InvalidInputError('Enter a valid guest count.'), 'create-reservation')).toBe('Enter a valid guest count.');
    expect(toShownError(null, 'create-reservation')).toBeNull();
    expect(toLoadError(undefined, 'load-events')).toBeNull();
    expect(isUnsafeToRepeat('Enter a valid guest count.')).toBe(false);
    expect(isUnsafeToRepeat(null)).toBe(false);
});
