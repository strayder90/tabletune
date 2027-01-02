import {expect, test} from 'vitest';

import {emailAddress, isPlaceholderEmail} from '@/utils/emailAddress';

test.each([
    [' Mia.Miller@Gmail.com ', 'mia.miller@gmail.com'],
    ['mia@red-cross.org', 'mia@red-cross.org'],
    ['mia+bar@mail.example.co.uk', 'mia+bar@mail.example.co.uk'],
    // Only the ending itself is reserved, not a name that contains it.
    ['mia@invalid.com', 'mia@invalid.com'],
    ['mia@not-luminus.org', 'mia@not-luminus.org'],
])('takes "%s" as it is, without another ending', (typed, address) => {
    expect(emailAddress.parse(typed)).toBe(address);
});

test.each([
    ['', 'Enter a valid email address'],
    ['mia', 'Enter a valid email address'],
    ['mia@', 'Enter a valid email address'],
    ['mia@retro', 'Enter a valid email address'],
    ['mia miller@gmail.com', 'Enter a valid email address'],
    ['mia@retro.org.invalid', 'Use an address where this person gets their email'],
    ['MIA@SOMETHING.INVALID', 'Use an address where this person gets their email'],
    ['mia@luminus.org', 'Use an address where this person gets their email'],
])('refuses "%s", where no email could arrive', (typed, reason) => {
    expect(emailAddress.safeParse(typed).error?.issues[0]?.message).toBe(reason);
});

test('tells logins from before everybody had a real email from real ones', () => {
    expect(['mia@retro.org.invalid', 'Mia@Luminus.org'].every(isPlaceholderEmail)).toBe(true);
    expect(['mia@retro.org', 'mia@gmail.com'].some(isPlaceholderEmail)).toBe(false);
});
