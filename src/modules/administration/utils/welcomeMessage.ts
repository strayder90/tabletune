import {WELCOME_URL} from '@/constants/welcome';
import {TRIAL_DAYS} from '@/utils/organizationAccess';
import type {WelcomeRecipient} from '@modules/administration/types';

export function welcomeMessage({firstName, organization}: WelcomeRecipient) {
    return {
        subject: 'Welcome to Table Tune',
        message: [
            `Hello ${firstName},`, '',
            `your Table Tune account for ${organization} is ready.`, '',
            '1. Set your password with the link in the other email you got from us. Please check your spam folder too.',
            '2. Then open this page on your phone. It shows you how to install the app and log in:',
            WELCOME_URL, '',
            `Your ${TRIAL_DAYS} free days start with your first login.`, '', 'The Table Tune team',
        ].join('\r\n'),
    };
}

export function welcomeMailto(email: string, subject: string, message: string): string {
    const body = message.replace(/\r\n|\r|\n/g, '\r\n');

    return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject.replace(/[\r\n]/g, ' '))}&body=${encodeURIComponent(body)}`;
}
