import {describe, expect, test} from 'vitest';
import {z} from 'zod/v4';

import {zodResolver} from '@utils/zodResolver';

const testSchema = z.object({
    name: z.string().min(1, 'Name is required'),
    age: z.coerce.number().min(0, 'Age cannot be negative'),
    email: z.string().optional(),
});

type TestFormData = z.infer<typeof testSchema>;

describe('zodResolver', () => {
    const resolver = zodResolver<TestFormData>(testSchema);

    test('returns values and empty errors on valid data', () => {
        const result = resolver(
            {name: 'John', age: 25, email: 'john@test.com'},
            undefined,
            undefined as never
        );

        expect(result.values).toBeDefined();
        expect(result.values.name).toBe('John');
        expect(result.errors).toEqual({});
    });

    test('returns parsed values on success', () => {
        const result = resolver(
            {name: 'Test', age: 30, email: ''},
            undefined,
            undefined as never
        );

        expect(result.values).toBeDefined();
        expect(result.values.name).toBe('Test');
    });

    test('returns errors for invalid data', () => {
        const result = resolver(
            {name: '', age: -5, email: ''},
            undefined,
            undefined as never
        );

        expect(result.errors).toBeDefined();
        expect(Object.keys(result.errors).length).toBeGreaterThan(0);
    });

    test('returns error for empty required field', () => {
        const result = resolver(
            {name: '', age: 20, email: ''},
            undefined,
            undefined as never
        );

        expect(result.errors).toBeDefined();
        expect(result.errors).toHaveProperty('name');
    });

    test('returns error for invalid number', () => {
        const result = resolver(
            {name: 'John', age: -1, email: ''},
            undefined,
            undefined as never
        );

        expect(result.errors).toBeDefined();
        expect(result.errors).toHaveProperty('age');
    });

    test('returns empty values and errors on error result', () => {
        const result = resolver(
            {name: '', age: -1, email: ''},
            undefined,
            undefined as never
        );

        // On error, values should be empty record (cast to TFieldValues)
        expect(result.values).toBeDefined();
        expect(result.errors).toBeDefined();
    });
});
