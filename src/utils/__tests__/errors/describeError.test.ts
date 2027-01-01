import {expect, test, vi} from 'vitest';

import {FirestoreServiceError, RefusedError, UNCONFIRMED_CODE} from '@/services/errors';
import {toAppError} from '@utils/errors/appError';
import {describeError, printError} from '@utils/errors/describeError';

test('support sees what happened, where and when', () => {
    vi.useFakeTimers({now: new Date('2030-05-04T18:30:05Z')});

    try {
        window.history.replaceState(null, '', '/operations/reservations/aX93kd02Lm/edit');
        const error = toAppError(new FirestoreServiceError(UNCONFIRMED_CODE, 'x'), 'create-reservation');
        const lines = Object.fromEntries(describeError(error));

        expect(lines).toMatchObject({
            'Error code': 'TT-NET-003', Reference: error.reference, Operation: 'Create reservation', Result: 'Not confirmed', Category: 'Connection',
            Cause: 'unconfirmed', Page: 'Operations / reservations / edit', Connection: 'Online',
        });
        expect(lines.Time).toMatch(/04 May 2030/);
    } finally {
        vi.useRealTimers();
        window.history.replaceState(null, '', '/');
    }
});

test('neither the words of the error nor anything that identifies a person is copied', () => {
    window.history.replaceState(null, '', '/operations/reservations/aX93kd02Lm/edit?guest=Ada&phone=0641234567#token=abc');
    const error = new RefusedError('table/reserved', 'Ada Lovelace (+381641234567, ada@example.com) sits at table 4.');
    const text = printError(toAppError(Object.assign(error, {customData: {email: 'ada@example.com'}, stack: 'at guestProfiles/aX93kd02Lm'}), 'save-floor'));

    window.history.replaceState(null, '', '/');
    expect(text).not.toMatch(/Ada|381|064|@|aX93kd02Lm|guestProfiles|token|https?:/);
    expect(text.split('\n').map((line) => line.split(':')[0])).toEqual([
        'Error code', 'Reference', 'Operation', 'Result', 'Category', 'Cause', 'Time', 'Page', 'Connection', 'App version', 'Device',
    ]);
});

test('support sees that the device had no connection', () => {
    const offline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    expect(printError(toAppError(new FirestoreServiceError('firestore/unavailable', 'x'), 'save-floor'))).toContain('Connection: Offline');
    offline.mockRestore();
});
