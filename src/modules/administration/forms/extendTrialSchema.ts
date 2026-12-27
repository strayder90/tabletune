import {z} from 'zod';

const MAX_EXTRA_DAYS = 365;

/** The number stays a text while it is typed. */
export const extendTrialSchema = z.object({
    days: z.string().trim().refine(
        (days) => /^\d+$/.test(days) && Number(days) >= 1 && Number(days) <= MAX_EXTRA_DAYS, `Enter a number from 1 to ${MAX_EXTRA_DAYS}`
    ),
});

export type ExtendTrialFormValues = z.infer<typeof extendTrialSchema>;
