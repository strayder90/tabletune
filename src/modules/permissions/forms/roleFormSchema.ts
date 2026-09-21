import {z} from 'zod/v4';

/**
 * Allowed role name characters: must start alphanumeric, then letters,
 * numbers, spaces, underscores, hyphens, ampersands, apostrophes and
 * parentheses. Matches venue/event naming conventions.
 */
const ROLE_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _\-&'()]*$/;

export const roleFormSchema = z
    .object({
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
        /**
         * CRUD resource → 4-bit mask. Absent resources simply never get a
         * value (reads as 0 = no access).
         */
        permissions: z.record(
            z.string(),
            z
                .number()
                .int('Permission masks must be whole numbers')
                .min(0, 'Permission masks cannot be negative')
                .max(15, 'Permission masks cannot exceed 15 (ALL)')
        ).default({}),
        /** Capability flag → enabled state. Absent flags read as false. */
        capabilities: z.record(z.string(), z.boolean()).default({}),
    })
    .refine(
        (values) => {
            const hasCrud = Object.values(values.permissions).some((mask) => mask > 0);
            const hasCapability = Object.values(values.capabilities).some((enabled) => enabled === true);

            return hasCrud || hasCapability;
        },
        {message: 'Select at least one permission', path: ['permissions']}
    );

export type RoleFormValues = z.infer<typeof roleFormSchema>;

export const DEFAULT_ROLE_FORM_VALUES: RoleFormValues = {
    name: '',
    description: '',
    permissions: {},
    capabilities: {},
};
