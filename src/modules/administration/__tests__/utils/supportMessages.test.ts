import {expect, test} from 'vitest';

import {makeOrganization, makeSupportMessage} from '@modules/administration/__tests__/fixtures';
import {filterSupportMessages, getAnswerLink} from '@modules/administration/utils/supportMessages';

test.each([
    ['its text', 'SOUND'],
    ['the sender', ' ivo '],
    ['the login', 'ivo@retro.org'],
    ['the address for the answer', 'private@'],
    ['the venue', 'garden'],
    ['the organization', 'blue group'],
])('finds a message by %s', (_by, search) => {
    const wanted = makeSupportMessage('wanted', {
        text: 'A sound, please', senderName: 'Ivo Idea', account: 'ivo@retro.org.invalid', contact: 'ivo.private@example.com', venueName: 'Garden', organizationId: 'blue',
    });
    const other = makeSupportMessage('other', {account: 'mia@other.org', contact: 'mia@example.com', venueName: null});

    expect(filterSupportMessages([other, wanted], search, [{...makeOrganization('blue'), name: 'Blue Group'}])).toEqual([wanted]);
});

test.each([
    ['mia+work@example.com', 'mailto:mia%2Bwork@example.com?subject=Your%20message%20to%20TableTune'],
    // The sender could try to add another recipient.
    ['mia@example.com?bcc=all@example.com', 'mailto:mia@example.com%3Fbcc%3Dall@example.com?subject=Your%20message%20to%20TableTune'],
])('answers only at the address itself: %s', (address, link) => {
    expect(getAnswerLink(address)).toBe(link);
});
