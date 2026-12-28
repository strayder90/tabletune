import {z} from 'zod';

import {MAX_SUPPORT_TEXT_LENGTH} from '@modules/settings/constants/support';
import {contactSchema} from '@modules/settings/forms/supportMessageSchema';

export const requestPlanSchema = z.object({
    contact: contactSchema,
    message: z.string().trim().max(MAX_SUPPORT_TEXT_LENGTH, `Use at most ${MAX_SUPPORT_TEXT_LENGTH} characters`),
});

export type RequestPlanFormValues = z.infer<typeof requestPlanSchema>;
