import {z} from 'zod/v4';

export const eventFormSchema = z.object({
    name: z.string().min(1, 'Event name is required'),
    // Text while editing, so the field can be cleared; an empty price is saved as 0.
    entryPrice: z.string().regex(/^(\d+(\.\d{1,2})?)?$/, 'Enter a price, such as 10 or 12.50'),
    description: z.string().optional(),
    startDate: z.string().min(1, 'Event date is required'),
    startTime: z.string().min(1, 'Event time is required'),
    endTime: z.string().min(1, 'End time is required'),
    status: z.enum(['draft', 'confirmed', 'completed', 'cancelled']).default('draft'),
    category: z.string().optional(),
    coverImageUrl: z.string().optional(),
    floorMapId: z.string().min(1, 'Floor map is required'),
});

export type EventFormValues = z.infer<typeof eventFormSchema>;
