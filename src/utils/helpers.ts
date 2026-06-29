export function sum(a: number, b: number): number {
    return a + b;
}

/**
 * Recursively strips `undefined` values from nested objects.
 * Firestore rejects `undefined` in field values — use this before
 * writing any data that may contain partial map fields.
 *
 * Arrays and primitives are returned as-is.
 */
export function stripUndefined<T>(value: T): T {
    if (Array.isArray(value)) {
        return value.map(stripUndefined) as unknown as T;
    }

    if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
        const result: Record<string, unknown> = {};

        for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
            if (val !== undefined) {
                result[key] = stripUndefined(val);
            }
        }

        return result as T;
    }

    return value;
}
