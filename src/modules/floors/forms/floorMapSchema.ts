import {z} from 'zod';

import {isValidHexColor} from '@modules/floors/utils/floorMapUtils';

export const floorMapSchema = z.object({
    name: z.string().trim().min(1, 'Name is required'),
    canvasWidth: z.number().int().positive('Must be a positive number'),
    canvasHeight: z.number().int().positive('Must be a positive number'),
    gridStep: z.number().int().positive('Must be a positive number'),
    backgroundColor: z.string().refine(
        (val) => isValidHexColor(val),
        {error: 'Must be a valid hex color (e.g. #333333)'}
    ),
});

export type FloorMapFormValues = z.infer<typeof floorMapSchema>;
