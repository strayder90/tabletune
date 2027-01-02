import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import {WELCOME_URL} from '@/constants/welcome';
import {sendPasswordEmail} from '@/services/identityToolkit';

vi.mock('@/firebase/config', () => ({firebaseConfig: {apiKey: 'test-key'}}));
vi.mock('@/firebase/emulator-config', () => ({useFirebaseEmulators: true}));

const request = vi.fn<typeof fetch>();
const failure = (message: string) => new Response(JSON.stringify({error: {message}}), {status: 400});
const sent = () => new Response('{}', {status: 200});
const body = (index: number) => JSON.parse(request.mock.calls[index][1]!.body as string);

beforeEach(() => {
    request.mockReset();
    vi.stubGlobal('fetch', request);
});
afterEach(() => vi.unstubAllGlobals());

test('password emails mark setup on this deployment’s welcome page', async () => {
    request.mockResolvedValueOnce(sent());
    await sendPasswordEmail('alex@example.test');
    expect(body(0)).toEqual({requestType: 'PASSWORD_RESET', email: 'alex@example.test', continueUrl: WELCOME_URL + '?flow=onboarding'});
    expect(request).toHaveBeenCalledTimes(1);
});

test.each(['UNAUTHORIZED_DOMAIN', 'INVALID_CONTINUE_URI', 'UNAUTHORIZED_DOMAIN : Domain not allowlisted by project'])('still sends the password email when Firebase rejects %s', async code => {
    request.mockResolvedValueOnce(failure(code)).mockResolvedValueOnce(sent());
    await sendPasswordEmail('alex@example.test');
    expect(request).toHaveBeenCalledTimes(2);
    expect(body(1)).toEqual({requestType: 'PASSWORD_RESET', email: 'alex@example.test'});
});

test.each(['TOO_MANY_ATTEMPTS_TRY_LATER', 'INVALID_EMAIL', 'EMAIL_NOT_FOUND'])('does not repeat a rejected email for %s', async code => {
    request.mockResolvedValueOnce(failure(code));
    await expect(sendPasswordEmail('alex@example.test')).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
});

test.each([
    ['RESET_PASSWORD_EXCEED_LIMIT', 'auth/too-many-requests'],
    ['QUOTA_EXCEEDED : Exceeded daily quota for email sending', 'auth/too-many-requests'],
    ['TOO_MANY_ATTEMPTS_TRY_LATER : Try again later', 'auth/too-many-requests'],
    ['SOMETHING_NEW : Nobody knows it', 'auth/unknown'],
])('reads the code of %s', async (message, code) => {
    request.mockResolvedValueOnce(failure(message));
    await expect(sendPasswordEmail('alex@example.test')).rejects.toMatchObject({code});
});

test('does not retry a network failure and surfaces an unsuccessful fallback', async () => {
    request.mockRejectedValueOnce(new TypeError('Network unavailable'));
    await expect(sendPasswordEmail('alex@example.test')).rejects.toMatchObject({code: 'auth/network-request-failed'});
    expect(request).toHaveBeenCalledTimes(1);
    request.mockReset().mockResolvedValueOnce(failure('UNAUTHORIZED_DOMAIN')).mockResolvedValueOnce(failure('TOO_MANY_ATTEMPTS_TRY_LATER'));
    await expect(sendPasswordEmail('alex@example.test')).rejects.toMatchObject({code: 'auth/too-many-requests'});
    expect(request).toHaveBeenCalledTimes(2);
});
