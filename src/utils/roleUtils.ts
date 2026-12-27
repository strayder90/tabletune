import type {AppUser, UserRole} from '@/types/firestore';

/** Everybody added on the Staff page gets a login under this domain. */
export const TEAM_EMAIL_DOMAIN = '@luminus.org';

/** True for a login that was made on the Staff page. Owners sign up with an address of their own. */
export function isTeamLogin(email: string | undefined | null): boolean {
    return Boolean(email?.toLowerCase().endsWith(TEAM_EMAIL_DOMAIN));
}

/** The owner an organization is named after. Their account can't be switched off, or nobody could undo it. */
export function isMainOwner(user: Pick<AppUser, 'id' | 'organizationId'>): boolean {
    return user.organizationId === user.id;
}

/** True for somebody whose account was switched off on the Staff page. `firestore.rules` decides the same way. */
export function isAccountOff(user: Pick<AppUser, 'id' | 'organizationId' | 'isActive'> | undefined | null): boolean {
    return user?.isActive === false && !isMainOwner(user);
}

/** The one who runs TableTune. Such an account belongs to no organization and has only the Administration page. */
export function isSuperAdmin(role: UserRole | undefined | null): boolean {
    return role === 'super_admin';
}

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
