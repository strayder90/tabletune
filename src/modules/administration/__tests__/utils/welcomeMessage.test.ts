import {expect, test} from 'vitest';

import {welcomeMailto, welcomeMessage} from '@modules/administration/utils/welcomeMessage';
import {WELCOME_URL} from '@/constants/welcome';
import {TRIAL_DAYS} from '@/utils/organizationAccess';

test('message keeps supplied names as plain text and uses the shared welcome destination and trial', () => {
    const {message} = welcomeMessage({organizationId: 'o1', firstName: '<Alex>', organization: 'Müller & Sons', email: 'alex@example.test'});

    expect(message).toContain('Hello <Alex>,\r\n');
    expect(message).toContain('Müller & Sons');
    expect(message).toContain(WELCOME_URL);
    expect(message).toContain(`Your ${TRIAL_DAYS} free days start with your first login.`);
});

test('mail draft encodes addresses, accents, punctuation and normalizes line breaks', () => {
    const href = welcomeMailto('alex+team@example.test', 'Grüße & hello\nBcc: other', 'Hello\nMüller & Sons\r\nWelcome\rTeam');
    const [recipient, query] = href.slice(7).split('?');
    const params = new URLSearchParams(query);

    expect(decodeURIComponent(recipient)).toBe('alex+team@example.test');
    expect(params.get('subject')).toBe('Grüße & hello Bcc: other');
    expect(params.get('body')).toBe('Hello\r\nMüller & Sons\r\nWelcome\r\nTeam');
    expect([...params.keys()]).toEqual(['subject', 'body']);
});
