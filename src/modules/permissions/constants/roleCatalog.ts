import type {ElementType} from 'react';
import type {Theme} from '@mui/material/styles';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import DashboardRounded from '@mui/icons-material/DashboardRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import RestaurantRounded from '@mui/icons-material/RestaurantRounded';

import type {PermissionDefinition, PermissionGroupId, PermissionGroup, SystemRoleDefinition} from '@/types/firestore';

/**
 * Deterministic Firestore document ids for the system roles collection.
 */
export const SYSTEM_ROLE_IDS = ['venue_owner', 'manager', 'hostess', 'staff'] as const;

export type SystemRoleId = (typeof SYSTEM_ROLE_IDS)[number];

/**
 * Display labels for role ids (system + custom fallback handled by callers).
 */
export const ROLE_LABELS: Record<string, string> = {
    venue_owner: 'Venue Owner',
    manager: 'Manager',
    hostess: 'Hostess',
    staff: 'Staff',
};

/**
 * Permission display groups — drive grouping in the permission group cards
 * and the read-only permission catalog.
 */
export const PERMISSION_GROUPS: PermissionGroup[] = [
    {id: 'dashboard', label: 'Dashboard'},
    {id: 'venue', label: 'Venue'},
    {id: 'reservations', label: 'Reservations'},
    {id: 'staff', label: 'Staff'},
];

/** Color token stored as a MUI palette path (e.g. `'primary.main'`). */
export type GroupColorToken = 'primary.main' | 'success.main' | 'secondary.main' | 'warning.main';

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
    reservations: {label: 'Reservations', icon: CalendarMonthRounded, color: 'secondary.main'},
    staff: {label: 'Staff', icon: GroupsRounded, color: 'warning.main'},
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
        case 'warning.main':
            return theme.palette.warning.main;
        default:
            return theme.palette.primary.main;
    }
}

/**
 * Global permission catalog — 15 deterministic, idempotent permission documents.
 * Seeded into Firestore by `useRoleSeed` via `ensurePermissions`.
 */
export const DEFAULT_PERMISSIONS_CATALOG: PermissionDefinition[] = [
    // ── Dashboard group ──
    {
        id: 'dashboard.view',
        name: 'View Dashboard',
        description: 'View the operations dashboard.',
        groupId: 'dashboard',
        groupLabel: 'Dashboard',
    },
    {
        id: 'activityLogs.view',
        name: 'View Activity Logs',
        description: 'View operational activity logs.',
        groupId: 'dashboard',
        groupLabel: 'Dashboard',
    },
    {
        id: 'guests.securityNotes.view',
        name: 'View Guest Security Notes',
        description: 'View guest security notes on profiles.',
        groupId: 'dashboard',
        groupLabel: 'Dashboard',
    },
    // ── Venue group ──
    {
        id: 'venues.manage',
        name: 'Manage Venues',
        description: 'Create, edit and deactivate venues.',
        groupId: 'venue',
        groupLabel: 'Venue',
    },
    {
        id: 'venues.switch',
        name: 'Switch Venues',
        description: 'Switch between the venues you have access to.',
        groupId: 'venue',
        groupLabel: 'Venue',
    },
    {
        id: 'floors.manage',
        name: 'Manage Floors',
        description: 'Create and edit floor maps.',
        groupId: 'venue',
        groupLabel: 'Venue',
    },
    {
        id: 'tables.manage',
        name: 'Manage Tables',
        description: 'Add, edit and remove tables.',
        groupId: 'venue',
        groupLabel: 'Venue',
    },
    // ── Reservations group ──
    {
        id: 'reservations.view',
        name: 'View Reservations',
        description: 'View reservations and their details.',
        groupId: 'reservations',
        groupLabel: 'Reservations',
    },
    {
        id: 'reservations.create',
        name: 'Create Reservations',
        description: 'Create new reservations.',
        groupId: 'reservations',
        groupLabel: 'Reservations',
    },
    {
        id: 'reservations.edit',
        name: 'Edit Reservations',
        description: 'Edit reservation details and table assignments.',
        groupId: 'reservations',
        groupLabel: 'Reservations',
    },
    {
        id: 'reservations.cancel',
        name: 'Cancel Reservations',
        description: 'Cancel existing reservations.',
        groupId: 'reservations',
        groupLabel: 'Reservations',
    },
    // ── Staff group ──
    {
        id: 'staff.view',
        name: 'View Staff',
        description: 'View the staff list and profiles.',
        groupId: 'staff',
        groupLabel: 'Staff',
    },
    {
        id: 'staff.create',
        name: 'Create Staff',
        description: 'Add new staff members.',
        groupId: 'staff',
        groupLabel: 'Staff',
    },
    {
        id: 'staff.update',
        name: 'Update Staff',
        description: 'Edit staff profiles and settings.',
        groupId: 'staff',
        groupLabel: 'Staff',
    },
    {
        id: 'staff.delete',
        name: 'Delete Staff',
        description: 'Remove staff members.',
        groupId: 'staff',
        groupLabel: 'Staff',
    },
];

/**
 * Permission id sets used to derive the system role default permissions.
 */
const DASHBOARD_PERMISSIONS: readonly string[] = ['dashboard.view', 'activityLogs.view', 'guests.securityNotes.view'];
const VENUE_MANAGE_PERMISSIONS: readonly string[] = ['venues.manage', 'venues.switch', 'floors.manage'];
const RESERVATION_PERMISSIONS: readonly string[] = ['reservations.view', 'reservations.create', 'reservations.edit', 'reservations.cancel'];
const STAFF_VIEW_PERMISSION: readonly string[] = ['staff.view'];

/**
 * System role catalog — seeded into Firestore by `useRoleSeed` via
 * `ensureSystemRoles`. These permission sets are authoritative and asserted
 * in the catalog tests (venue_owner=15, manager=12, hostess=8, staff=5).
 */
export const SYSTEM_ROLE_CATALOG: SystemRoleDefinition[] = [
    {
        id: 'venue_owner',
        name: 'Venue Owner',
        description: 'Full access to their venues and all management features.',
        permissions: DEFAULT_PERMISSIONS_CATALOG.map((permission) => permission.id),
    },
    {
        id: 'manager',
        name: 'Manager',
        description: 'Manages daily operations for one venue — staff, tables and reservations.',
        permissions: DEFAULT_PERMISSIONS_CATALOG
            .map((permission) => permission.id)
            .filter((id) => !VENUE_MANAGE_PERMISSIONS.includes(id)),
    },
    {
        id: 'hostess',
        name: 'Hostess',
        description: 'Manages guest seating and reservations.',
        permissions: [
            ...DASHBOARD_PERMISSIONS,
            ...STAFF_VIEW_PERMISSION,
            ...RESERVATION_PERMISSIONS,
        ],
    },
    {
        id: 'staff',
        name: 'Staff',
        description: 'General staff — reservations and tables.',
        permissions: [
            'dashboard.view',
            ...RESERVATION_PERMISSIONS,
        ],
    },
];
