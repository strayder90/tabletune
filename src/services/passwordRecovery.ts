import {sendPasswordResetEmail} from 'firebase/auth';

import {auth} from '@/firebase/authClient';
import {ONBOARDING_URL} from '@/constants/welcome';
import {InvalidInputError} from '@/services/errors';
import {isTeamLogin} from '@utils/teamLogin';

/** Recovery targets the typed mailbox only. Never try the synthetic team-login alias. */
export async function sendRecoveryEmail(email: string, setup: boolean): Promise<void> {
    if (isTeamLogin(email)) return;

    try {
        await sendPasswordResetEmail(auth, email, {url: setup ? ONBOARDING_URL : window.location.origin + '/?flow=recovery'});
    } catch (error: unknown) {
        const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;

        if (code === 'auth/user-not-found' || code === 'auth/user-disabled' || code === 'auth/invalid-credential') return;

        if (code === 'auth/too-many-requests') throw new InvalidInputError('Too many requests. Wait a few minutes before trying again.');

        throw new InvalidInputError('We couldn’t confirm the request. Check your inbox and connection before trying again.');
    }
}
