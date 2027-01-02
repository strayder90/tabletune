import {z} from 'zod';

import {MIN_PASSWORD_LENGTH} from '@/constants/password';

export function passwordChecks(password: string, confirm: string) {
    return [
        {label: `At least ${MIN_PASSWORD_LENGTH} characters`, met: password.length >= MIN_PASSWORD_LENGTH},
        {label: 'One uppercase letter', met: /[A-Z]/.test(password)},
        {label: 'One lowercase letter', met: /[a-z]/.test(password)},
        {label: 'One number', met: /[0-9]/.test(password)},
        {label: 'One special character (e.g. !, #, @)', met: /[!-/:-@[-`{-~]/.test(password)},
        {label: 'Passwords match', met: !!password && password === confirm},
    ];
}

export const actionPassword = z.object({password: z.string(), confirm: z.string()})
    .refine(({password, confirm}) => passwordChecks(password, confirm).every(check => check.met),
        {path: ['password'], message: 'Meet all password requirements.'});
