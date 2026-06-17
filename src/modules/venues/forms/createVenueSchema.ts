import {z} from 'zod';

const venueTypeLiterals = ['nightclub', 'restaurant', 'catering', 'bar', 'lounge', 'other'] as const;

export const createVenueSchema = z.object({
    name: z.string()
        .trim()
        .min(1, 'Name is required')
        .regex(/^[a-zA-Z0-9\s]+$/, 'Only letters, numbers, and spaces allowed'),
    type: z.enum(venueTypeLiterals),
    address: z.string().trim().min(1, 'Address is required'),
    active: z.boolean(),
});

export type CreateVenueFormValues = z.infer<typeof createVenueSchema>;
