import type {PermissionGate} from '@/hooks/permissions.hooks';
import type {CapabilityKey, CrudResourceKey, UserRole} from '@/types/firestore';
import type {PermissionActionValue} from '@/utils/permission';

/**
 * Test doubles for `usePermissionGate`.
 *
 * Components read permissions through the hook, so a suite that renders them
 * must supply a gate. Building the object literal inline in every suite repeats
 * the same fields and makes "deny one thing" tests easy to get wrong
 * (a forgotten `isReady` silently turns a denial test into a loading test), so
 * the two shapes every suite needs live here instead.
 */

/** A fully resolved gate that grants every CRUD bit and every capability. */
export function createPermissionGate(overrides?: Partial<PermissionGate>): PermissionGate {
    return {
        isReady: true,
        isError: false,
        retry: () => {},
        isBypass: false,
        isMainOwner: false,
        userRole: 'manager',
        can: () => true,
        hasCapability: () => true,
        ...overrides,
    };
}

/** A fully resolved gate that denies every CRUD bit and every capability. */
export function createDenyAllGate(overrides?: Partial<PermissionGate>): PermissionGate {
    return {
        isReady: true,
        isError: false,
        retry: () => {},
        isBypass: false,
        isMainOwner: false,
        userRole: 'staff',
        can: () => false,
        hasCapability: () => false,
        ...overrides,
    };
}

/**
 * A resolved gate granting only the listed resources (all four CRUD bits) and
 * only the listed capabilities — the "this role sees exactly these" shape most
 * feature suites need.
 */
export function createRoleGate(options: {
    resources?: readonly CrudResourceKey[];
    capabilities?: readonly CapabilityKey[];
    userRole?: UserRole;
}): PermissionGate {
    const resources = new Set<CrudResourceKey>(options.resources ?? []);
    const capabilities = new Set<CapabilityKey>(options.capabilities ?? []);

    return createPermissionGate({
        userRole: options.userRole ?? 'manager',
        can: (resource: CrudResourceKey, _action: PermissionActionValue) => resources.has(resource),
        hasCapability: (key: CapabilityKey) => capabilities.has(key),
    });
}
