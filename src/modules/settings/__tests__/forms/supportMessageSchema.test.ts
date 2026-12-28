import {describe, expect, test} from 'vitest';

import {supportMessageSchema} from '@modules/settings/forms/supportMessageSchema';

const message = {topic: 'problem', text: 'The floor is empty', contact: 'mia@example.com'};

describe('supportMessageSchema', () => {
    test('takes an email address, without the spaces around it', () => {
        expect(supportMessageSchema.parse({...message, contact: ' mia@example.com '}).contact).toBe('mia@example.com');
    });

    test.each(['', 'mia', 'mia@example', '+381 64 123 4567', 'call me'])('refuses "%s", because nobody could answer', (contact) => {
        expect(supportMessageSchema.safeParse({...message, contact}).success).toBe(false);
    });

    test('refuses a message of spaces, and one that the database would refuse', () => {
        expect(supportMessageSchema.safeParse({...message, text: '   '}).success).toBe(false);
        expect(supportMessageSchema.safeParse({...message, text: 'a'.repeat(2000)}).success).toBe(true);
        expect(supportMessageSchema.safeParse({...message, text: 'a'.repeat(2001)}).success).toBe(false);
    });
});
