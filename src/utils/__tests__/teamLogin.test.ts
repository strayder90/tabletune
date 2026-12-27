import {describe, expect, test} from 'vitest';

import {isValidSlug, suggestSlug, toSlug} from '@/utils/teamLogin';

describe('toSlug', () => {
    test.each([
        ['Bella Vista', 'bella-vista'],
        ['  Café Đorđe & Co. ', 'cafe-djordje-co'],
        ['Žuta Kuća 21', 'zuta-kuca-21'],
        ['Ресторан', ''],
        ['a'.repeat(39) + ' bar', 'a'.repeat(39)],
    ])('%s', (name, slug) => {
        expect(toSlug(name)).toBe(slug);
    });
});

describe('suggestSlug', () => {
    test('numbers a name that somebody else has', () => {
        expect(suggestSlug('Retro', [])).toBe('retro');
        expect(suggestSlug('Retro', ['retro'])).toBe('retro-2');
        expect(suggestSlug('Retro', ['retro', 'retro-2'])).toBe('retro-3');
    });

    test('never gives away the ending of the older team logins', () => {
        expect(suggestSlug('Luminus', [])).toBe('luminus-2');
    });
});

test.each([['bella-vista', true], ['retro-2', true], ['Bella', false], ['bella vista', false], ['-retro', false], ['retro.org', false], ['', false]])(
    'accepts "%s" as an ending: %s', (slug, valid) => {
        expect(isValidSlug(slug)).toBe(valid);
    }
);
