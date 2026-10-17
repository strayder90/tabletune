import type {PermissionGate} from '@/hooks/permissions.hooks';
import {isPermissionExpressionSatisfied} from '@/utils/permission';
import type {SettingsGate} from '@modules/settings/types';

/**
 * Fail-closed settings gate evaluation — delegates to the SHARED
 * `isPermissionExpressionSatisfied` primitive so the hub, the drawer
 * (`navGating`) and the route guard (`PermissionGuard`) can never drift apart:
 *
 * - no gate → true (visible to every operator who can open the dashboard),
 * - `!permissions.isReady` → false (never flash entries that may disappear),
 * - `'any'` → at least one element satisfied; an empty expression denies,
 * - `'crud'` → `permissions.can(resource, action)`.
 *
 * `roles` allow-lists on capability elements are ANDed on top of the capability
 * flag, and bypass levels always pass — the shared helper owns those rules.
 */
export function isSettingsGateSatisfied(gate: SettingsGate | undefined, permissions: PermissionGate): boolean {
    if (!gate) {
        return true;
    }

    if (!permissions.isReady) {
        return false;
    }

    if (gate.kind === 'any') {
        // Empty expression denies: an OR over nothing is not a grant.
        return gate.gates.some((entry) => isPermissionExpressionSatisfied(entry, permissions));
    }

    return permissions.can(gate.resource, gate.action);
}
