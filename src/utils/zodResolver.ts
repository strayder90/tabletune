import type {FieldValues, ResolverResult, ResolverOptions} from 'react-hook-form';
import {z} from 'zod/v4';

/**
 * Minimal inline zod resolver for react-hook-form.
 *
 * Eliminates the need for the `@hookform/resolvers` package.
 * Supports Zod 4 schemas using `z.safeParse`.
 */
export function zodResolver<TFieldValues extends FieldValues>(
    schema: z.ZodType<TFieldValues>
): (
    values: TFieldValues,
    _context: undefined,
    _options: ResolverOptions<TFieldValues>
) => ResolverResult<TFieldValues> {
    return (values, _context, _options) => {
        const parsed = schema.safeParse(values);

        if (parsed.success) {
            return {values: parsed.data as TFieldValues, errors: {} as Record<string, never>};
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const errors: Record<string, any> = {};

        for (const issue of parsed.error.issues) {
            const path = issue.path.join('.');

            if (path && !errors[path]) {
                errors[path] = {
                    type: issue.code,
                    message: issue.message,
                };
            }
        }

        return {values: {} as Record<string, never>, errors};
    };
}
