import {describe, expect, test} from 'vitest';

import {stripUndefined} from '@/utils/helpers';

describe('preparing data for Firestore, which refuses undefined', () => {
    test('leaves out what is not set, also inside lists and nested parts, and keeps every other empty value', () => {
        const data = {
            name: 'Hall', note: undefined, count: 0, isOpen: false, text: '', owner: null,
            zone: {color: undefined, tables: []}, tables: [{id: '1', label: undefined}, 'two', null],
        };

        expect(stripUndefined(data)).toStrictEqual({
            name: 'Hall', count: 0, isOpen: false, text: '', owner: null, zone: {tables: []}, tables: [{id: '1'}, 'two', null],
        });
    });

    test('keeps a date a date, which has no fields of its own', () => {
        const startsAt = new Date(0);

        expect(stripUndefined({startsAt}).startsAt).toBe(startsAt);
    });

    test('does not change what it was given', () => {
        const data = {note: undefined, zone: {color: undefined}};

        stripUndefined(data);
        expect(data).toStrictEqual({note: undefined, zone: {color: undefined}});
    });

    test.each(['text', 7, null, undefined])('passes on %s as it is', (value) => {
        expect(stripUndefined(value)).toBe(value);
    });
});
