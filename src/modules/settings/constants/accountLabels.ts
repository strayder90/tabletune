import type {UserRole} from '@/types/firestore';

/**
 * Display labels for every `UserRole` member — the read-only "Role" value on
 * the Account surface.
 *
 * Declared as a `Record<UserRole, string>` so a new union member fails the
 * type-check until it has copy. `super_admin` is a system-level role that is
 * never assignable in-app; it only ever appears as a profile badge.
 *
 * `venue_owner` deliberately matches `STAFF_ROLE_LABELS.venue_owner` in
 * `@modules/staff/types` — the same human is labelled the same way wherever the
 * app names their role.
 */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
    super_admin: 'Super Admin',
    venue_owner: 'Venue Owner',
    manager: 'Manager',
    hostess: 'Hostess',
    staff: 'Staff',
};

/** Rendered in place of an absent role — the shared em dash, never a blank cell. */
export const UNKNOWN_ROLE_LABEL = '—';

/**
 * Resolves a (possibly absent) role to its display label.
 *
 * A partial profile document can reach the Account surface without a `role`;
 * rather than rendering an empty cell this returns {@link UNKNOWN_ROLE_LABEL},
 * and it never throws.
 */
export function resolveRoleLabel(role: UserRole | undefined | null): string {
    return (role && USER_ROLE_LABELS[role]) || UNKNOWN_ROLE_LABEL;
}
