import {describe, expect, test} from 'vitest';
import {eventFormSchema} from '@modules/events/validation/eventFormSchema';

const validFormData = {
    name: 'Test Event',
    description: 'A test event',
    startDate: '2026-06-15',
    startTime: '20:00',
    endTime: '06:00',
    entryPrice: '0',
    status: 'draft',
    category: '',
    coverImageUrl: '',
    floorMapId: 'fm-1',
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

    test('rejects empty startDate', () => {
        const result = eventFormSchema.safeParse({...validFormData, startDate: ''});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('startDate'))).toBe(true);
        }
    });


    test.each(['', '0', '15', '12.5', '12.50'])('accepts the entry price "%s"', (entryPrice) => {
        expect(eventFormSchema.safeParse({...validFormData, entryPrice}).success).toBe(true);
    });

    test.each(['-1', '12.555', 'abc'])('rejects the entry price "%s"', (entryPrice) => {
        const result = eventFormSchema.safeParse({...validFormData, entryPrice});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('entryPrice'))).toBe(true);
        }
    });

    test('rejects empty startTime', () => {
        const result = eventFormSchema.safeParse({...validFormData, startTime: ''});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('startTime'))).toBe(true);
        }
    });

    test('rejects empty floorMapId', () => {
        const result = eventFormSchema.safeParse({...validFormData, floorMapId: ''});
        expect(result.success).toBe(false);
        if (!result.success) {
            expect(result.error.issues.some((i) => i.path.includes('floorMapId'))).toBe(true);
        }
    });
});
