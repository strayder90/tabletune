import {useCallback, useState} from 'react';

import {useSendPasswordResetEmail} from '@/hooks/account.hooks';
import type {PasswordResetState} from '@modules/settings/types';

/**
 * Sends a password-reset email to the account's own address.
 *
 * Not a form: the address is already known (the signed-in profile), so the
 * surface is a single button. The auth hook never rejects — it STORES a mapped
 * error — so success is derived from that stored error plus the settled state:
 * `isSent` is true only after a send has finished without a failure, and the
 * previous result is cleared as each new send starts.
 */
export function useSendPasswordReset(email: string): PasswordResetState {
    const {sendResetEmail, isPending, error, reset} = useSendPasswordResetEmail();
    const [submitted, setSubmitted] = useState(false);

    const sendReset = useCallback(async (): Promise<void> => {
        reset();
        setSubmitted(true);

        await sendResetEmail(email);
    }, [email, reset, sendResetEmail]);

    return {
        sendReset,
        isPending,
        error: error ? error.message : null,
        isSent: submitted && !isPending && error === null,
    };
}
