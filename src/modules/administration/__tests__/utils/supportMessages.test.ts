import {expect, test} from 'vitest';

import {getAnswerLink} from '@modules/administration/utils/supportMessages';

test.each([
    ['mia+work@example.com', 'mailto:mia%2Bwork@example.com?subject=Your%20message%20to%20TableTune'],
    // The sender could try to add another recipient.
    ['mia@example.com?bcc=all@example.com', 'mailto:mia@example.com%3Fbcc%3Dall@example.com?subject=Your%20message%20to%20TableTune'],
])('answers only at the address itself: %s', (address, link) => {
    expect(getAnswerLink(address)).toBe(link);
});
