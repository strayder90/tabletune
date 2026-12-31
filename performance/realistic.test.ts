import {afterEach, describe, expect, test, vi} from 'vitest';

import {ANY_GUEST, bookingDetails, chooseProfile, contactOf, eventAt, guestNameOf, idOf} from './realistic';

const range = (length: number) => Array.from({length}, (_, index) => index);
const today = {days: 0, round: 1, isWaiting: false};

describe('the realistic guests and bookings', () => {
    afterEach(() => vi.unstubAllEnvs());

    test('are asked for by name, and the old ones stay the default', () => {
// The container passes the setting on, and it is empty when nobody chose.
        vi.stubEnv('PERF_FIXTURE_PROFILE', '');
        expect(chooseProfile()).toBe('legacy');
        expect(chooseProfile('realistic')).toBe('realistic');
        expect(() => chooseProfile('real')).toThrow('legacy or realistic');
    });

    test('are the same in every run', () => {
        expect(guestNameOf(29)).toEqual({firstName: 'Mirza', lastName: 'Lukić'});
        expect(idOf('org', 'guest', 1)).toBe(idOf('org', 'guest', 1));
        expect(bookingDetails(40, today, ['a', 'b', 'c'])).toEqual(bookingDetails(40, today, ['a', 'b', 'c']));
    });

    test('can be told apart: ids like those of Firestore, and a name for every guest of a day', () => {
        const ids = range(20_000).map((index) => idOf('org', 'reservation', index));

        expect(new Set([...ids, idOf('org', 'guest', 0), idOf('other', 'reservation', 0)]).size).toBe(20_002);
        for (const id of ids.slice(0, 500)) expect(id).toMatch(/^[A-Za-z0-9]{20}$/);
        expect(new Set(range(1_000).map((index) => Object.values(guestNameOf(index)).join(' '))).size).toBe(1_000);
        for (const index of range(1_000)) expect(guestNameOf(index).lastName).toMatch(new RegExp(`^(${ANY_GUEST})$`));
    });

    test('miss a phone number or an address now and then, and are taken by several people', () => {
        const contacts = range(1_000).map(contactOf);

        expect(contacts.filter(({phoneNumber}) => !phoneNumber)).toHaveLength(400);
        expect(contacts.filter(({email}) => !email).length).toBeGreaterThan(600);
        expect(new Set(range(60).map((index) => bookingDetails(index, today, ['a', 'b', 'c']).reservedBy))).toEqual(new Set(['a', 'b', 'c']));
    });

    test('have a table only while somebody can come or sits there', () => {
        const all = range(600).flatMap((index) => [
            bookingDetails(index, today, ['a']), bookingDetails(index, {...today, round: 0}, ['a']),
            bookingDetails(index, {...today, days: 3}, ['a']), bookingDetails(index, {...today, isWaiting: true}, ['a']),
        ]);

        expect(new Set(all.filter(({keepsTable}) => keepsTable).map(({status}) => status))).toEqual(new Set(['confirmed', 'checked_in']));
        expect(new Set(all.map(({status}) => status))).toEqual(new Set(['confirmed', 'checked_in', 'waiting', 'cancelled', 'completed', 'no_show']));
    });

    test('belong to events of all kinds, and only the next one is close', () => {
        const events = range(52).map((index) => eventAt(index, 52, 3));

        expect(events[0]).toEqual({name: 'Night 0', weeksAgo: 0, status: 'confirmed', venue: 0});
        expect(events.filter(({weeksAgo}) => weeksAgo < 0).map(({weeksAgo}) => weeksAgo).toSorted((a, b) => a - b)).toEqual([-2, -1]);
        expect(events.filter(({weeksAgo, status}) => weeksAgo > 0 && status === 'confirmed').length).toBeGreaterThan(25);
        expect(new Set(events.map(({venue}) => venue))).toEqual(new Set([0, 1, 2]));
        expect(new Set(events.map(({status}) => status))).toEqual(new Set(['confirmed', 'cancelled', 'completed', 'draft']));
        // A small venue has only what the old profile gave it.
        expect(eventAt(1, 2, 1)).toMatchObject({weeksAgo: 1, venue: 0});
    });
});
