import {z} from 'zod/v4';

export const eventFormSchema = z.object({
    name: z.string().min(1, 'Event name is required'),
    venueId: z.string().min(1, 'Venue is required'),
    description: z.string().optional(),
    startDate: z.string().min(1, 'Event date is required'),
    startTime: z.string().optional().default('20:00'),
    capacityMin: z.coerce.number().min(0, 'Min capacity cannot be negative').optional().nullable(),
    capacityMax: z.coerce.number().min(0, 'Max capacity cannot be negative').optional().nullable(),
    status: z.enum(['draft', 'confirmed', 'completed', 'cancelled']).default('draft'),
    category: z.string().optional(),
    coverImageUrl: z.string().optional(),
    floorMapId: z.string().optional(),
})
.superRefine((data, ctx) => {
    // If both min and max capacity are set, max must be >= min
    // eslint-disable-next-line eqeqeq
    if (data.capacityMin != null && data.capacityMax != null && data.capacityMax < data.capacityMin) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Max capacity must be greater than or equal to min capacity',
            path: ['capacityMax'],
        });
    }
});

export type EventFormValues = z.infer<typeof eventFormSchema>;
