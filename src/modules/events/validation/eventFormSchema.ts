import {z} from 'zod/v4';

import {findEventHoursProblem, type VenueHours} from '@/utils/operations';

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

/** The form of a venue with working hours: an event takes place while the venue is open. `startDate` is the evening of the event. */
export function eventFormSchemaFor(venue: VenueHours) {
    return eventFormSchema.superRefine(({startDate, startTime, endTime}, context) => {
        const problem = findEventHoursProblem({night: startDate, startTime, endTime}, venue);

        if (problem) context.addIssue({code: 'custom', path: [problem.field], message: problem.message});
    });
}
