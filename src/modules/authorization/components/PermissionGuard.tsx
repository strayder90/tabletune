import React from 'react';
import {Navigate, Outlet, useLocation, useNavigate} from 'react-router-dom';

import {selectAuthInitialized, selectIsAuthenticated} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction, isPermissionExpressionSatisfied, isRoleAllowed} from '@/utils/permission';
import LoadingSpinner from '@modules/app/components/LoadingSpinner';
import ErrorState from '@modules/app/components/ErrorState';
import type {PermissionGuardProps} from '@modules/authorization/types';

const NO_ACCESS_TITLE = 'No access';
const NO_ACCESS_DESCRIPTION =
    'You do not have permission to view this area. Ask an administrator if you need access.';
const LOAD_ERROR_TITLE = 'Could not load your permissions';
const LOAD_ERROR_DESCRIPTION =
    "We couldn't read your account's permissions. This is usually a temporary connection problem. Please try again.";

/**
 * Route-level permission enforcement (Phase 2 RBAC).
 *
 * Renders its `<Outlet/>` only when the signed-in user's resolved role grants
 * the requested CRUD bit or capability flag. Unauthorized visitors either get
 * redirected (`redirectTo`) or an inline "No access" state — the app never
 * silently renders a protected page.
 *
 * Resolution order (each row is a terminal decision):
 *  1. auth not initialized → render nothing (prevents a redirect flash),
 *  2. unauthenticated → redirect to `/` (mirrors `AuthorizationGuard`),
 *  3. no `resource` / `capability` / `any` / `mainOwnerOnly`, or `any` mixed with a single
 *     gate → render nothing + DEV console error (misuse must not accidentally
 *     grant access),
 *  4. permission gate still resolving → `LoadingSpinner`,
 *  5. profile/role read FAILED → retryable error state (`retry` re-runs the
 *     read; the answer is still fail-closed, so nothing is rendered),
 *  6. allowed (any `any` entry satisfied, and inside the optional `roles`
 *     allow-list) → `<Outlet/>`,
 *  7. denied + `redirectTo` → redirect (carrying `state.from`),
 *  8. denied without `redirectTo` → inline "No access" state with a
 *     "Go to dashboard" action.
 */
function PermissionGuard({
    resource,
    action = PermissionAction.READ,
    capability,
    any,
    mainOwnerOnly = false,
    roles,
    redirectTo,
}: PermissionGuardProps): React.JSX.Element | null {
    const location = useLocation();
    const navigate = useNavigate();
    const isAuthenticated = useAppSelector(selectIsAuthenticated);
    const authInitialized = useAppSelector(selectAuthInitialized);
    const {isReady, isError, retry, isBypass, isMainOwner, userRole, can, hasCapability} = usePermissionGate();

    // 1 — wait for Firebase's auth listener before making any routing decision.
    if (!authInitialized) {
        return <LoadingSpinner />;
    }

    // 2 — mirror AuthorizationGuard so a deep link into a protected area lands
    // on the sign-in page instead of an empty spinner.
    if (!isAuthenticated) {
        return <Navigate to='/' replace state={{from: location}}/>;
    }

    const hasAnyGate = any !== undefined && any.length > 0;
    const hasSingleGate = mainOwnerOnly || resource !== undefined || capability !== undefined;
    const hasNoGate = !hasAnyGate && !hasSingleGate;
    // Mixing the OR expression with a single gate has no coherent reading
    // (AND them and one audience is locked out; ignore one and a developer's
    // intent is silently dropped), so it is treated as misuse, not precedence.
    const isMisused = hasAnyGate && hasSingleGate;

    if (hasNoGate || isMisused) {
        if (import.meta.env.DEV) {
            // eslint-disable-next-line no-console
            console.error(
                isMisused
                    ? '[PermissionGuard] `any` is mutually exclusive with `resource` / `capability` — rendering nothing.'
                    : '[PermissionGuard] Requires a `resource`, a `capability` or an `any` prop — rendering nothing.'
            );
        }

        return null;
    }

    // 4 — evaluating before the role settles would flash "no access" at users
    // who do have access.
    if (!isReady) {
        return <LoadingSpinner />;
    }

    // 5 — the gate settled on a FAILED read (denied/missing profile, unreadable
    // role document). Fail-closed, so the protected page stays unrendered, but
    // a retry is the honest answer here: without this branch the visitor stares
    // at a spinner that a dead query can never resolve.
    if (isError) {
        return (
            <ErrorState
                title={LOAD_ERROR_TITLE}
                description={LOAD_ERROR_DESCRIPTION}
                onRetry={retry}
            />
        );
    }

    // Shared fail-closed evaluation context — the same shape `navGating` and
    // `settingsGates` feed to `@utils/permission`, so the route guard cannot
    // drift from the drawer or the settings hub.
    const evaluation = {isBypass, userRole, can, hasCapability};

    // Optional enum allow-list, ANDed on top of the bitmask/capability answer.
    // Bypass levels are org administrators and always pass; a missing/other
    // level denies (fail-closed).
    const isRoleGateAllowed = isRoleAllowed(roles, evaluation);

    // OR mode: any satisfied entry opens the route. Fail-closed — an empty
    // expression can never satisfy, and a CRUD entry ignores `roles` (the
    // allow-list exists for the surfaces the rules authorize by ENUM, which are
    // capability-backed).
    const isAllowedByGate = hasAnyGate
        ? any!.some((entry) => isPermissionExpressionSatisfied(entry, evaluation))
        : (resource !== undefined ? can(resource, action) : hasCapability(capability!));

    const isAllowed = mainOwnerOnly ? isMainOwner : isRoleGateAllowed && isAllowedByGate;

    // 6
    if (isAllowed) {
        return <Outlet />;
    }

    // 7 — replace so the denied URL never lands in history.
    if (redirectTo) {
        return <Navigate to={redirectTo} replace state={{from: location}}/>;
    }

    // 8 — no escape hatch configured: explain and offer a safe route out.
    return (
        <ErrorState
            title={NO_ACCESS_TITLE}
            description={NO_ACCESS_DESCRIPTION}
            primaryAction={{
                label: 'Go to dashboard',
                onClick: () => { navigate('/dashboard', {replace: true}); },
            }}
        />
    );
}

export default PermissionGuard;
