import {describe, expect, test} from 'vitest';
import {eventFormSchema} from '@modules/events/validation/eventFormSchema';

const validFormData = {
    name: 'Test Event',
    venueId: 'venue-1',
    description: 'A test event',
    startDate: '2026-06-15',
    startTime: '20:00',
    capacityMin: null,
    capacityMax: null,
    status: 'draft',
    category: '',
    coverImageUrl: '',
    floorMapId: '',
};

describe('eventFormSchema', () => {
    test('validates correct form data', () => {
        const result = eventFormSchema.safeParse(validFormData);
        expect(result.success).toBe(true);
    });

    test('rejects empty name', () => {
        const result = eventFormSchema.safeParse({...validFormData, name: ''});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('name'))).toBe(true);
        }
    });

    test('rejects empty venueId', () => {
        const result = eventFormSchema.safeParse({...validFormData, venueId: ''});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('venueId'))).toBe(true);
        }
    });

    test('rejects empty startDate', () => {
        const result = eventFormSchema.safeParse({...validFormData, startDate: ''});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('startDate'))).toBe(true);
        }
    });



    test('rejects capacityMax less than capacityMin', () => {
        const result = eventFormSchema.safeParse({
            ...validFormData,
            capacityMin: 100,
            capacityMax: 50,
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('capacityMax'))).toBe(true);
        }
    });

    test('rejects negative capacityMin', () => {
        const result = eventFormSchema.safeParse({
            ...validFormData,
            capacityMin: -1,
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('capacityMin'))).toBe(true);
        }
    });

    test('rejects negative capacityMax', () => {
        const result = eventFormSchema.safeParse({
            ...validFormData,
            capacityMax: -5,
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('capacityMax'))).toBe(true);
        }
    });

    test('defaults startTime to 20:00 when not provided', () => {
        const {startTime, ...rest} = validFormData;
        const result = eventFormSchema.safeParse(rest);
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.startTime).toBe('20:00');
        }
    });




});
