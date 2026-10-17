import type {PermissionGate} from '@/hooks/permissions.hooks';
import type {NavItem, NavItemGate} from '@modules/dashboard/types';
import type {CrudResourceKey} from '@/types/firestore';
import {PermissionAction, isPermissionExpressionSatisfied, isRoleAllowed} from '@/utils/permission';
import type {PermissionExpression} from '@/utils/permission';

/**
 * Gates a nav destination whose access is expressed as a CRUD READ bit.
 *
 * Every gated nav entry points at a page the user must be able to READ, so
 * READ is the correct bit for all of them. The gate still carries the full
 * `NavItemGate` union so a future entry can demand more.
 */
export function crudReadGate(resource: CrudResourceKey): NavItemGate {
    return {kind: 'crud', resource, action: PermissionAction.READ};
}

/**
 * Gates a nav destination reachable through ANY of several permissions.
 *
 * Used where one page has two legitimate audiences whose access is expressed
 * differently (e.g. `/venues`: an owner holds the `venues` READ bit, an
 * org-assigned team member holds the `venues.switch` capability). Building the
 * entry from the same expression the route uses keeps the drawer entry and the
 * route guard from drifting apart.
 */
export function anyGate(gates: PermissionExpression[]): NavItemGate {
    return {kind: 'any', gates};
}

/**
 * Evaluates one `NavItemGate` against the resolved permission gate.
 *
 * Fail-closed: while the gate is still resolving (`isReady === false`) an
 * entry is treated as hidden. The alternative — showing the full menu and then
 * removing entries once the role lands — reads as a broken drawer, and the
 * route guard blocks the destination either way.
 *
 * An absent gate means "always visible" (static placeholders such as the
 * disabled "Reports Dashboard").
 */
export function isNavGateSatisfied(gate: NavItemGate | undefined, permissions: PermissionGate): boolean {
    if (!gate) {
        return true;
    }

    if (!permissions.isReady) {
        return false;
    }

    if (gate.kind === 'capability') {
        return permissions.hasCapability(gate.capability) && isRoleAllowed(gate.roles, permissions);
    }

    if (gate.kind === 'any') {
        // Empty expression denies: an OR over nothing is not a grant.
        return gate.gates.some((entry) => isPermissionExpressionSatisfied(entry, permissions));
    }

    return permissions.can(gate.resource, gate.action);
}

/** True when a nav entry's gate is satisfied (or it has no gate). */
export function isNavItemVisible(item: NavItem, permissions: PermissionGate): boolean {
    return isNavGateSatisfied(item.gate, permissions);
}
