import {describe, expect, test} from 'vitest';

import {ChangedMeanwhileError} from '@/services/errors';
import {explainColleagueChange} from '@modules/reservations/utils/colleagueChanges';
import {toShownError} from '@utils/errors/appError';

const names = {
    timeZone: 'Europe/Vienna',
    table: (id: string) => id === 't2' ? 'T2' : undefined,
    person: (id: string) => id === 'mia' ? 'Mia Kos' : undefined,
};
const explain = (current: Record<string, unknown>) => (explainColleagueChange(new ChangedMeanwhileError(current), names) as Error).message;

describe('what a form says when a colleague changed the same', () => {
    test.each([
        [{guestsCount: 4}, 'changed the number of guests to 4'],
        [{status: 'waiting', tableId: null}, 'moved the guests to the waiting list'],
        [{tableId: null}, 'took the guests off the table'],
        [{tableId: 't2', status: 'checked_in'}, 'checked the guests in and moved the guests to table T2'],
        [{tableId: 't9'}, 'moved the guests to another table'],
        [{serviceDate: '2026-06-10', startsAt: '2026-06-10T22:30:00.000Z', endsAt: null}, 'moved the reservation to June 11, 00:30'],
        [{date: '2026-06-10', time: '19:30'}, 'moved the reservation to June 10, 19:30'],
        [{date: undefined, time: undefined}, 'changed the time'],
        [{guestName: {firstName: 'Ada', lastName: 'Kos'}}, 'changed the name to Ada Kos'],
        [{firstName: 'Ada', lastName: 'Kos', phoneNumber: '+43 1'}, 'changed the name to Ada Kos and changed the phone number to +43 1'],
        [{firstName: 'Ada'}, 'changed the name to Ada'],
        [{phoneNumber: null, email: ''}, 'removed the phone number and removed the email'],
        [{email: 'a@b.at', tag: null, notes: ''}, 'changed the email to a@b.at, removed the tag and removed the notes'],
        [{tag: 'VIP', notes: 'Window', reservedBy: 'mia'}, 'set the tag to VIP, changed the notes to “Window” and changed “Reserved by” to Mia Kos'],
        [{reservedBy: 'gone'}, 'changed “Reserved by” to somebody else'],
        [{notes: 'x'.repeat(200)}, `changed the notes to “${'x'.repeat(80)}…”`],
    ])('%j', (current, text) => {
        expect(explain(current)).toBe(`A colleague ${text}. Save again to use your version instead.`);
    });

    test('is a warning with a code for support, and every other error stays as it is', () => {
        const shown = toShownError(explainColleagueChange(new ChangedMeanwhileError({guestsCount: 4}), names), 'change-reservation');
        const other = new Error('offline');

        expect(shown).toMatchObject({code: 'TT-RES-006', title: 'A colleague changed this too', severity: 'warning', cause: 'changed-meanwhile'});
        expect(explainColleagueChange(other, names)).toBe(other);
    });
});
