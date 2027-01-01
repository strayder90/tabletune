import {z} from 'zod';

import {findPeriodError} from '@modules/administration/utils/overviewPeriod';

export const periodSchema = z.object({from: z.string(), to: z.string()}).superRefine(({from, to}, context) => {
    const message = findPeriodError(from, to, new Date());

    if (message) context.addIssue({code: 'custom', path: ['to'], message});
});

export type PeriodFormValues = z.infer<typeof periodSchema>;
