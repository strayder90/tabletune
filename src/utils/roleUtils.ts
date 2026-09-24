import type {UserRole} from '@/types/firestore';

/**
 * True for org-assigned team roles (manager / hostess / staff).
 *
 * These users are created by a `venue_owner` and are bound to an organization
 * (`organizationId`) plus one or more venues (`venueIds`). They never go
 * through onboarding — that flow is reserved for first-time venue owners.
 */
export function isStaffRole(role: UserRole | undefined | null): boolean {
    return role === 'manager' || role === 'hostess' || role === 'staff';
}
