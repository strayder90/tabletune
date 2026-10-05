import React from 'react';

import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import type {CanProps} from '@modules/authorization/types';

/**
 * Renders its children only when the signed-in user's resolved role grants the
 * requested permission.
 *
 * `PermissionGuard` decides whether a ROUTE renders; `Can` decides whether a
 * CONTROL exists. Wrapping a button, a table column or a dialog action in `Can`
 * keeps unauthorized actions out of the DOM entirely — a disabled button still
 * tells the operator the action exists, and invites them to ask for it.
 *
 * Evaluation mirrors the guard: exactly one of `resource` / `capability` is
 * required, `action` defaults to READ, and an unresolved gate hides the subtree
 * (fail-closed) so nothing flashes into view before the role lands.
 *
 * Mutating Firestore remains the last line of defence — these are UI affordances
 * for READ gates, not the security boundary. See `PermissionGuard` for routes.
 */
function Can({resource, action = PermissionAction.READ, capability, fallback = null, children}: CanProps): React.ReactNode {
    const {isReady, can, hasCapability} = usePermissionGate();

    // Misuse must not grant access: with no gate to evaluate, hide everything.
    if (resource === undefined && capability === undefined) {
        if (import.meta.env.DEV) {
            // eslint-disable-next-line no-console
            console.error('[Can] Requires a `resource` or a `capability` prop — rendering nothing.');
        }

        return fallback;
    }

    // Evaluating before the role settles would flash a control at a user who
    // may not be allowed it — the inverse of a wrong flash is a brief absence.
    if (!isReady) {
        return fallback;
    }

    const isAllowed = resource !== undefined ? can(resource, action) : hasCapability(capability!);

    return isAllowed ? children : fallback;
}

export default Can;
