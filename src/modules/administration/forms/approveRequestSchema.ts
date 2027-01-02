import {z} from 'zod';

import {emailAddress} from '@/utils/emailAddress';

export const approveRequestSchema = z.object({
    organizationName: z.string().trim().min(1, 'Name is required').max(100, 'Use at most 100 characters'),
    ownerEmail: emailAddress,
});

export type ApproveRequestFormValues = z.infer<typeof approveRequestSchema>;
