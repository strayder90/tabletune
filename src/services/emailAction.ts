import {applyActionCode, checkActionCode, confirmPasswordReset, verifyPasswordResetCode} from 'firebase/auth';

import {auth} from '@/firebase/authClient';
import {ONBOARDING_URL, WELCOME_URL} from '@/constants/welcome';

const actions = {
    verifyEmail: {operation: 'VERIFY_EMAIL', title: 'Verify email address', success: 'Email address verified!'},
    recoverEmail: {operation: 'RECOVER_EMAIL', title: 'Restore previous email address', success: 'Email address restored!'},
    verifyAndChangeEmail: {operation: 'VERIFY_AND_CHANGE_EMAIL', title: 'Confirm new email address', success: 'Email address changed!'},
    revertSecondFactorAddition: {operation: 'REVERT_SECOND_FACTOR_ADDITION', title: 'Remove added second factor', success: 'Second factor removed!'},
};

export type EmailAction = {
    email: string;
    title: string;
    success: string;
    password: boolean;
    setup: boolean;
    submit: (password: string) => Promise<void>;
};

/** Only a presentation hint. Never navigate to this value or take account identity from the URL. */
export function isSetupLink(query: string): boolean {
    const params = new URLSearchParams(query);
    const url = params.get('continueUrl');

    return params.get('mode') === 'resetPassword' && (url === WELCOME_URL || url === ONBOARDING_URL);
}

export async function inspectEmailAction(query: string): Promise<EmailAction | null> {
    const params = new URLSearchParams(query);
    const mode = params.get('mode');
    const code = params.get('oobCode');

    if (!mode || !code?.trim() || params.getAll('mode').length !== 1 || params.getAll('oobCode').length !== 1) return null;

    if (mode === 'resetPassword') {
        const setup = isSetupLink(query);
        const email = await verifyPasswordResetCode(auth, code);

        return {
            email, setup, password: true,
            title: setup ? 'Create your password' : 'Reset your password',
            success: setup ? 'Your password is ready!' : 'Password successfully reset!',
            submit: password => confirmPasswordReset(auth, code, password),
        };
    }

    if (!Object.hasOwn(actions, mode)) return null;
    const action = actions[mode as keyof typeof actions];
    const info = await checkActionCode(auth, code);

    if (info.operation !== action.operation || !info.data.email) return null;

    return {...action, email: info.data.email, setup: false, password: false, submit: () => applyActionCode(auth, code)};
}

export function actionFailure(error: unknown) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : '';

    if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') return 'weak';

    if (code === 'auth/expired-action-code' || code === 'auth/invalid-action-code' ||
        code === 'auth/user-disabled' || code === 'auth/user-not-found') return 'invalid';

    return 'unknown';
}
