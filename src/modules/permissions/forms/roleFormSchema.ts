import {z} from 'zod/v4';

/**
 * Allowed role name characters: must start alphanumeric, then letters,
 * numbers, spaces, underscores, hyphens, ampersands, apostrophes and
 * parentheses. Matches venue/event naming conventions.
 */
const ROLE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _\-&'()]*$/;

export const roleFormSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, 'Role name is required')
        .max(50, 'Role name must be 50 characters or less')
        .regex(
            ROLE_NAME_PATTERN,
            'Role name can only contain letters, numbers, spaces, and _ - & \' ( )'
        ),
    description: z
        .string()
        .trim()
        .max(200, 'Description must be 200 characters or less')
        .optional()
        .default(''),
    permissionIds: z
        .array(z.string())
        .min(1, 'Select at least one permission'),
});

export type RoleFormValues = z.infer<typeof roleFormSchema>;

export const DEFAULT_ROLE_FORM_VALUES: RoleFormValues = {
    name: '',
    description: '',
    permissionIds: [],
};
