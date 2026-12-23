import {z} from 'zod';

const venueTypeLiterals = ['nightclub', 'restaurant', 'catering', 'bar', 'lounge', 'other'] as const;
const localTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm');
const period = z.object({opens: localTime, closes: localTime});
const serviceHours = z.object({
    monday: z.array(period), tuesday: z.array(period), wednesday: z.array(period),
    thursday: z.array(period), friday: z.array(period), saturday: z.array(period), sunday: z.array(period),
    dateOverrides: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.array(period)).optional(),
    closed: z.boolean().optional(),
});

function isTimeZone(value: string): boolean {
    try {
        new Intl.DateTimeFormat('en', {timeZone: value}).format();

        return true;
    } catch {
        return false;
    }
}

export const createVenueSchema = z.object({
    name: z.string()
        .trim()
        .min(1, 'Name is required')
        .regex(/^[a-zA-Z0-9\s]+$/, 'Only letters, numbers, and spaces allowed'),
    type: z.enum(venueTypeLiterals),
    address: z.string().trim().min(1, 'Address is required'),
    active: z.boolean(),
    dayToDayBusiness: z.boolean(),
    defaultFloorCount: z.union([z.literal(1), z.literal(2)]).optional(),
    timeZone: z.string().refine((value) => !value || isTimeZone(value), 'Enter a valid IANA timezone').optional(),
    serviceHours: serviceHours.optional(),
}).superRefine((value, context) => {
    if (value.type === 'restaurant' && value.serviceHours && !value.timeZone) {
        context.addIssue({code: 'custom', path: ['timeZone'], message: 'A venue timezone is required for service hours'});
    }
});

export type CreateVenueFormValues = z.infer<typeof createVenueSchema>;
