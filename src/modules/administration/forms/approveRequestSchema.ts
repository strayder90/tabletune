import {z} from 'zod';

import {isSlugTaken, isValidSlug} from '@/utils/teamLogin';

export function createApproveRequestSchema(takenSlugs: readonly string[]) {
    return z.object({
        organizationName: z.string().trim().min(1, 'Name is required').max(100, 'Use at most 100 characters'),
        slug: z.string().trim()
            .refine(isValidSlug, 'Use small letters, numbers and dashes, such as bella-vista')
            .refine((slug) => !isSlugTaken(slug, takenSlugs), 'Another organization already uses this ending'),
        ownerEmail: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address')),
    });
}

export type ApproveRequestFormValues = z.infer<ReturnType<typeof createApproveRequestSchema>>;
