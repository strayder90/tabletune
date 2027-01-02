import {useState} from 'react';

import type {Notice} from '@modules/app/types';
import {useResendPasswordEmail} from '@/hooks/users.hooks';
import {toShownError} from '@utils/errors/appError';

interface StaffInvitation {
    notice: Notice | undefined;
    clearNotice: () => void;
    /** After somebody was added. Without the email the account is there all the same. */
    announce: (email: string, emailSent: boolean) => void;
    sendAgain: (email: string) => void;
    isSending: boolean;
}

/** What people read about the email with which a new colleague chooses a password, and sending it once more. */
export function useStaffInvitation(): StaffInvitation {
    const [notice, setNotice] = useState<Notice>();
    const {mutate, isPending} = useResendPasswordEmail();

    const sendAgain = (email: string) => {
        if (isPending) return;

        setNotice(undefined);
        mutate(email, {
            onSuccess: () => setNotice({severity: 'success', text: `A password setup email has been sent to ${email}.`}),
            onError: (error) => {
                const shown = toShownError(error, 'send-password-email');

                warn(email, typeof shown === 'string' ? shown : `${shown!.title}. ${shown!.message}`);
            },
        });
    };

    const warn = (email: string, text: string) => setNotice({
        severity: 'warning', text, action: {label: 'Send again', onClick: () => sendAgain(email)},
    });

    return {
        notice,
        clearNotice: () => setNotice(undefined),
        announce: (email, emailSent) => {
            if (emailSent) setNotice({severity: 'success', text: `Staff member added. A password setup email has been sent to ${email}.`});
            else warn(email, 'The staff account was created, but we couldn’t send the password setup email. Please try sending it again.');
        },
        sendAgain,
        isSending: isPending,
    };
}
