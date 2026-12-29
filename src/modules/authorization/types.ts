import type {CapabilityKey, CrudResourceKey, UserRole, Venue} from '@/types/firestore';
import type {PermissionActionValue, PermissionExpression} from '@/utils/permission';

export interface AuthorizationGuardProps {
    redirectTo?: string;
}

export interface LocationState {
    from?: {
        pathname?: string;
    };
}

/**
 * Props of `PermissionGuard`.
 *
 * Exactly ONE of `resource` / `capability` / `any` must be supplied — they are
 * mutually exclusive evaluation modes:
 * - `resource` + `action` → bitmask check against the role's CRUD mask
 *   (`venues: 1|2|4|8|15`),
 * - `capability` → boolean flag check (`dashboard.view`, `roles.manage`, …),
 * - `any` → OR over a list of CRUD/capability entries.
 *
 * Supplying none of them — or combining `any` with `resource` / `capability` —
 * is a developer error: the guard renders `null` and logs to the console in DEV
 * rather than silently granting access.
 */
export interface PermissionGuardProps {
    /** CRUD resource to check. Mutually exclusive with `capability` / `any`. */
    resource?: CrudResourceKey;
    /** CRUD bit to require. Defaults to `PermissionAction.READ`. */
    action?: PermissionActionValue;
    /** Capability flag to check. Mutually exclusive with `resource` / `any`. */
    capability?: CapabilityKey;
    /**
     * OR-expression: the route opens when ANY entry is granted.
     *
     * Use when a page has two legitimate audiences whose access is expressed
     * differently (e.g. one reaches it through a CRUD bit, another through a
     * capability). `any` is evaluated as an OR over the entries; the first
     * satisfied entry admits the visitor.
     *
     * Mutually exclusive with `resource` / `capability`: mixing a single gate
     * with an OR is a developer error (DEV console error, renders nothing)
     * rather than a silently-ignored precedence rule. `roles` still ANDs on
     * top of the resolved answer.
     */
    any?: PermissionExpression[];
    /** Only the owner who registered the organization gets in. Used instead of `resource`, `capability` and `any`. */
    mainOwnerOnly?: boolean;
    /**
     * Optional allow-list of `users.role` levels, ANDed on top of the
     * `resource` / `capability` check. Omit it to gate on the bitmask alone.
     *
     * It exists for the surfaces the rules authorize by ENUM rather than by a
     * permission: role-document writes are `roleIn(['venue_owner','manager'])`
     * in `firestore.rules`, so a custom role holding `roles.manage` still
     * cannot write one. Without this prop the app would show a role-admin
     * surface the rules refuse — the app and the rules disagree, and the user
     * eats a permission-denied.
     *
     * Bypass levels (`super_admin`, `venue_owner`) are organization
     * administrators and always pass — the allow-list never locks an
     * organization admin out of its own admin surface.
     *
     * The asymmetry is deliberate and safe: the app may be STRICTER than the
     * rules (a `manager` without `roles.manage` sees no page although the
     * rules would allow the write), never looser.
     */
    roles?: UserRole[];
    /**
     * Where to send an unauthorized visitor. Omit to render the inline
     * "No access" state instead.
     *
     * NEVER point this at a route that is itself permission-gated — the two
     * guards bounce against each other and the app deadlocks on redirects.
     */
    redirectTo?: string;
}

export interface UseOnboardingGateReturn {
    /** true = has venues, false = no venues, null = never resolved */
    hasVenues: boolean | null;
    /** Resolved venue list — undefined until the query resolves. */
    venues: Venue[] | undefined;
    isLoading: boolean;
    isError: boolean;
    error: Error | null;
    refetch: () => void;
}

/**
 * Props of `Can` — the inline counterpart of `PermissionGuard`.
 *
 * `PermissionGuard` protects a ROUTE (it renders an `<Outlet/>` or a "No
 * access" state). `Can` protects a CONTROL: it hides the wrapped subtree unless
 * the resolved role grants the requested bit or capability.
 *
 * Hidden, not disabled: a greyed-out "Add Venue" button still advertises an
 * action the operator may never perform, so the whole control disappears.
 *
 * Resolution matches `PermissionGuard`: supply exactly one of `resource` /
 * `capability`. If both are passed, `resource` decides (documented precedence,
 * not an accident).
 */
export interface CanProps {
    /** CRUD resource to check. Mutually exclusive with `capability`. */
    resource?: CrudResourceKey;
    /** CRUD bit to require. Defaults to `PermissionAction.READ`. */
    action?: PermissionActionValue;
    /** Capability flag to check. Mutually exclusive with `resource`. */
    capability?: CapabilityKey;
    /**
     * Rendered instead of `children` when the permission is absent or the gate
     * has not resolved yet. Defaults to nothing.
     *
     * Use it for structural placeholders only (e.g. an empty-state message).
     */
    fallback?: React.ReactNode;
    children: React.ReactNode;
}
