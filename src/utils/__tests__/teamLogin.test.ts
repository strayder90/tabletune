import {describe, expect, test} from 'vitest';

import {getTeamLoginDomain, isTeamLogin, isValidSlug, suggestSlug, toShownLogin, toSlug, toStoredLogin} from '@/utils/teamLogin';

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

describe('the login of a team member', () => {
    test('is stored under an address that nobody can own, and shown as it was typed', () => {
        const stored = toStoredLogin(' Maria@Retro-2.org ');

        expect(stored).toBe('maria@retro-2.org.invalid');
        expect(toShownLogin(stored)).toBe('maria@retro-2.org');
        expect(isTeamLogin(stored)).toBe(true);
    });

    test.each([
        ['made before organizations had a name of their own', 'maria@luminus.org', true],
        ['of an owner', 'mila@gmail.com', false],
        ['of an owner at a real .org with a department', 'mila@mail.retro.org', false],
    ])('leaves a login alone that was %s', (_kind, address, isTeam) => {
        expect(toStoredLogin(address)).toBe(address);
        expect(toShownLogin(address)).toBe(address);
        expect(isTeamLogin(address)).toBe(isTeam);
    });

    test('ends with the name of the organization, or the shared one without a usable name', () => {
        expect(getTeamLoginDomain('retro')).toBe('retro.org');
        for (const slug of [undefined, null, '', 'Not A Slug']) expect(getTeamLoginDomain(slug)).toBe('luminus.org');
    });
});

test('somebody without an address has no team login', () => {
    expect([isTeamLogin(undefined), isTeamLogin(null), isTeamLogin('')]).toEqual([false, false, false]);
});
