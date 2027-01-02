/** Shared by Firebase's password continuation and the message sent by an administrator. */
export const WELCOME_URL = new URL('/welcome', globalThis.location?.origin ?? 'https://tabletuneio.web.app').href;

/** Where the password email of a new customer leads. It only chooses the wording and the offer to install the app. */
export const ONBOARDING_URL = WELCOME_URL + '?flow=onboarding';
