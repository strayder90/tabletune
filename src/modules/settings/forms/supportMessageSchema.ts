import {z} from 'zod';

import {MAX_SUPPORT_TEXT_LENGTH} from '@modules/settings/constants/support';

export const supportMessageSchema = z.object({
    topic: z.enum(['problem', 'question', 'idea']),
    text: z.string().trim().min(1, 'Write your message first').max(MAX_SUPPORT_TEXT_LENGTH, `Use at most ${MAX_SUPPORT_TEXT_LENGTH} characters`),
    contact: z.string().trim().max(254, 'Use at most 254 characters').pipe(z.email('Enter an email address')),
});

export type SupportMessageFormValues = z.infer<typeof supportMessageSchema>;
