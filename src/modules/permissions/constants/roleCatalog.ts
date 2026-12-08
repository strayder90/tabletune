import type {ElementType} from 'react';
import type {Theme} from '@mui/material/styles';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import DashboardRounded from '@mui/icons-material/DashboardRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import MapRounded from '@mui/icons-material/MapRounded';
import RestaurantRounded from '@mui/icons-material/RestaurantRounded';
import SecurityRounded from '@mui/icons-material/SecurityRounded';
import TableRestaurantRounded from '@mui/icons-material/TableRestaurantRounded';

import {CRUD_ACTION_BITS, PermissionAction} from '@/utils/permission';
import type {
    CapabilityKey,
    CrudResourceKey,
    PermissionDefinition,
    PermissionGroup,
    PermissionGroupId,
    RoleKind,
} from '@/types/firestore';

/**
 * The three default organization-owned role kinds. Seeded PER-ORGANIZATION as
 * independent role documents when an organization initializes — never global
 * system roles. Role names are labels; `kind` only marks which seeded default
 * a document is (badges/stats), it carries no authorization weight.
 */
export const DEFAULT_ROLE_KINDS: readonly RoleKind[] = ['manager', 'hostess', 'staff'] as const;

/** Display labels for the seeded default role kinds. */
export const DEFAULT_ROLE_KIND_LABELS: Record<RoleKind, string> = {
    manager: 'Manager',
    hostess: 'Hostess',
    staff: 'Staff',
};

/** Display descriptions for the seeded default role kinds. */
export const DEFAULT_ROLE_KIND_DESCRIPTIONS: Record<RoleKind, string> = {
    manager: 'Manages daily operations for one venue — staff, tables and reservations.',
    hostess: 'Manages guest seating and reservations.',
    staff: 'General staff — reservations and tables.',
};

/**
 * Deterministic Firestore document id for a seeded default role.
 *
 * Namespaced by organization so two organizations can never collide: a role
 * named "Manager" in Org A lives at `roles/<orgA>:manager`, Org B's at
 * `roles/<orgB>:manager` — completely independent documents with independent
 * permissions.
 */
export function defaultRoleDocId(orgId: string, kind: RoleKind): string {
    return `${orgId}:${kind}`;
}

/**
 * Permission display groups — drive grouping in the permission group cards
 * and the read-only permission catalog.
 */
export const PERMISSION_GROUPS: PermissionGroup[] = [
    {id: 'dashboard', label: 'Dashboard'},
    {id: 'venue', label: 'Venue'},
    {id: 'floors', label: 'Floor Maps'},
    {id: 'tables', label: 'Tables'},
    {id: 'operations', label: 'Operations'},
    {id: 'reservations', label: 'Reservations'},
    {id: 'staff', label: 'Staff'},
    {id: 'administration', label: 'Administration'},
];

/** Color token stored as a MUI palette path (e.g. `'primary.main'`). */
export type GroupColorToken =
    | 'primary.main'
    | 'success.main'
    | 'info.main'
    | 'secondary.main'
    | 'warning.main'
    | 'error.main';

/** Meta for each permission group: label, icon, and theme color token. */
export interface PermissionGroupMeta {
    label: string;
    icon: ElementType;
    color: GroupColorToken;
}

/**
 * Per-group visual meta — icon, label, and palette color token.
 * Used by `PermissionGroupCard` and the dialog header.
 */
export const permissionGroupMeta: Record<PermissionGroupId, PermissionGroupMeta> = {
    dashboard: {label: 'Dashboard', icon: DashboardRounded, color: 'primary.main'},
    venue: {label: 'Venue', icon: RestaurantRounded, color: 'success.main'},
    floors: {label: 'Floor Maps', icon: MapRounded, color: 'info.main'},
    tables: {label: 'Tables', icon: TableRestaurantRounded, color: 'secondary.main'},
    operations: {label: 'Operations', icon: EventAvailableRounded, color: 'info.main'},
    reservations: {label: 'Reservations', icon: CalendarMonthRounded, color: 'secondary.main'},
    staff: {label: 'Staff', icon: GroupsRounded, color: 'warning.main'},
    administration: {label: 'Administration', icon: SecurityRounded, color: 'error.main'},
};

/** Resolves a GroupColorToken to an actual CSS color string via the theme. */
export function resolveGroupColor(theme: Theme, token: GroupColorToken): string {
    switch (token) {
        case 'primary.main':
            return theme.palette.primary.main;
        case 'secondary.main':
            return theme.palette.secondary.main;
        case 'success.main':
            return theme.palette.success.main;
        case 'info.main':
            return theme.palette.info.main;
        case 'warning.main':
            return theme.palette.warning.main;
        case 'error.main':
            return theme.palette.error.main;
        default:
            return theme.palette.primary.main;
    }
}

// ── CRUD resources ──

export interface CrudResourceDef {
    key: CrudResourceKey;
    name: string;
    description: string;
    groupId: PermissionGroupId;
}

/** The six CRUD resources. Each maps to a bitmask on the role document. */
export const CRUD_RESOURCE_DEFS: readonly CrudResourceDef[] = [
    {
        key: 'venues',
        name: 'Venues',
        description: 'Add, edit and remove venues.',
        groupId: 'venue',
    },
    {
        key: 'floors',
        name: 'Floor Maps',
        description: 'Add, edit and remove maps.',
        groupId: 'floors',
    },
    {
        key: 'tables',
        name: 'Tables',
        description: 'Add, edit and remove tables.',
        groupId: 'tables',
    },
    {
        key: 'events',
        name: 'Events',
        description: 'Add, edit and remove events.',
        groupId: 'operations',
    },
    {
        key: 'reservations',
        name: 'Reservations',
        description: 'Add, edit and remove reservations.',
        groupId: 'reservations',
    },
    {
        key: 'staff',
        name: 'Staff',
        description: 'Add, edit and remove staff.',
        groupId: 'staff',
    },
];

/** Keys of every CRUD resource, in display order. */
export const CRUD_RESOURCE_KEYS: readonly CrudResourceKey[] = CRUD_RESOURCE_DEFS.map((def) => def.key);

// ── Capability flags ──

export interface CapabilityDef {
    key: CapabilityKey;
    name: string;
    description: string;
    groupId: PermissionGroupId;
}

/** The six individual capability flags. Each maps to a boolean on the role. */
export const CAPABILITY_DEFS: readonly CapabilityDef[] = [
    {
        key: 'dashboard.view',
        name: 'View Dashboard',
        description: 'View the operations dashboard.',
        groupId: 'dashboard',
    },
    {
        key: 'activityLogs.view',
        name: 'View Activity Logs',
        description: 'View operational activity logs.',
        groupId: 'dashboard',
    },
    {
        key: 'floorPreview.view',
        name: 'View Floor Preview',
        description: 'View the floor preview on the dashboard.',
        groupId: 'dashboard',
    },
    {
        key: 'analytics.view',
        name: 'View Analytics & Reports',
        description: 'View the analytics and reports dashboard.',
        groupId: 'dashboard',
    },
    {
        key: 'venues.switch',
        name: 'Switch Venues',
        description: 'Switch between the venues you have access to.',
        groupId: 'venue',
    },
    {
        key: 'roles.manage',
        name: 'Manage Roles',
        description: 'Edit roles and their permissions.',
        groupId: 'administration',
    },
];

/** Keys of every capability flag, in display order. */
export const CAPABILITY_KEYS: readonly CapabilityKey[] = CAPABILITY_DEFS.map((def) => def.key);

/**
 * Global permission catalog — 12 deterministic, idempotent permission
 * documents (6 CRUD resources + 6 capability flags). Seeded into Firestore by
 * `useRoleSeed` via `ensurePermissions`. This is the single source of truth
 * for the catalog tab and the role form groups.
 */
export const DEFAULT_PERMISSIONS_CATALOG: readonly PermissionDefinition[] = [
    ...CRUD_RESOURCE_DEFS.map((def) => ({
        id: def.key,
        name: def.name,
        description: def.description,
        groupId: def.groupId,
        groupLabel: permissionGroupMeta[def.groupId].label,
        type: 'crud' as const,
        resource: def.key,
        actions: [...CRUD_ACTION_BITS],
    })),
    ...CAPABILITY_DEFS.map((def) => ({
        id: def.key,
        name: def.name,
        description: def.description,
        groupId: def.groupId,
        groupLabel: permissionGroupMeta[def.groupId].label,
        type: 'capability' as const,
        capability: def.key,
    })),
];

// ── Default role permission masks ──

export interface RoleMaskDefaults {
    permissions: Record<CrudResourceKey, number>;
    capabilities: Record<CapabilityKey, boolean>;
}

/**
 * Default PER-ORGANIZATION role permissions (seeded by `ensureOrgDefaultRoles`
 * via `useRoleSeed`). Each organization receives its own independent copies —
 * editing one organization's Manager can never affect another's.
 *
 * The masks mirror the roles' effective (rules-enforced) access before the
 * bitmask refactor, so permission enforcement (a later phase) is
 * behavior-preserving. `venue_owner` is deliberately NOT here: it is the
 * organization administrator level stored on `users.role`, not a configurable
 * role.
 *
 * All three seeded kinds carry the THREE original dashboard capabilities
 * (`dashboard.view`, `activityLogs.view` and `floorPreview.view`) — the
 * dashboard is their landing surface, so a seeded team member always sees
 * their own live feed and floor preview. The newer `analytics.view` capability
 * is manager-only by default. Role-specific
 * differentiation happens on the CRUD masks instead: Manager owns venue
 * resources and role management, Hostess/Staff are operations-only (zero
 * venues/floors/tables).
 *
 * Hostess and Staff additionally carry `venues.switch: true`, which is the
 * half of the `/venues` OR gate that admits an org-assigned team member: they
 * never own a venue, so they never carry the `venues` READ bit, but they are
 * bound to venues through their user doc `venueIds` and MUST be able to open
 * `/venues` to pick their active venue. Shipping `false` here made the seeded
 * roles unable to satisfy their own entry gate — a permanent "No access" dead
 * end. The capability opens a screen only (the rules do not test capability
 * flags), and with `venues: 0` the page stays read-only for them: Create is
 * withheld without CREATE, Edit/Delete without UPDATE/DELETE.
 *
 * Manager keeps `venues.switch: false` on purpose — it already satisfies the
 * gate through the `venues` READ bit, and its capability map is deliberately
 * admin-controlled (an operator ticks it if a manager must switch).
 */
export const DEFAULT_ROLE_MASK_BY_KIND: Record<RoleKind, RoleMaskDefaults> = {
    manager: {
        permissions: {
            venues: PermissionAction.READ,
            floors: PermissionAction.ALL,
            tables: PermissionAction.ALL,
            events: PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE,
            reservations: PermissionAction.ALL,
            staff: PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE,
        },
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'floorPreview.view': true,
            'analytics.view': true,
            'venues.switch': false,
            'roles.manage': true,
        },
    },
    hostess: {
        permissions: {
            venues: 0,
            floors: 0,
            tables: 0,
            events: PermissionAction.READ,
            reservations: PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE,
            staff: PermissionAction.READ,
        },
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'floorPreview.view': true,
            'analytics.view': false,
            'venues.switch': true,
            'roles.manage': false,
        },
    },
    staff: {
        permissions: {
            venues: 0,
            floors: 0,
            tables: 0,
            events: PermissionAction.READ,
            reservations: PermissionAction.READ | PermissionAction.CREATE | PermissionAction.UPDATE,
            staff: 0,
        },
        capabilities: {
            'dashboard.view': true,
            'activityLogs.view': true,
            'floorPreview.view': true,
            'analytics.view': false,
            'venues.switch': true,
            'roles.manage': false,
        },
    },
};

/**
 * Total number of selectable actions across the catalog: 4 CRUD actions per
 * resource × 6 resources + 6 capability flags = 30. Used for the
 * "N of M actions" readouts on role cards.
 */
export const CATALOG_TOTAL_ACTIONS: number =
    CRUD_RESOURCE_KEYS.length * CRUD_ACTION_BITS.length + CAPABILITY_KEYS.length;
