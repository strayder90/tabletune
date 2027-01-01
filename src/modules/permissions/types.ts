import type {
    CapabilityKey,
    CapabilityMap,
    CrudPermissionMap,
    CrudResourceKey,
    PermissionGroupId,
    Role,
} from '@/types/firestore';
import type {PermissionActionValue} from '@/utils/permission';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';
import type {ShownError} from '@utils/errors/types';

// Re-exported so components consume the form values type from the module root.
export type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';

// ── Tabs ──

export type PermissionsTab = 'roles' | 'permissions';

// ── Derived stats ──

export interface RoleStats {
    totalRoles: number;
    /** Seeded per-organization defaults (Manager / Hostess / Staff). */
    defaultRoles: number;
    /** Roles the owner added: they have no `kind`. */
    customRoles: number;
    totalPermissions: number;
    usersPerRole: Record<string, number>;
}

/** Master-checkbox state derived for one permission group card. */
export interface GroupSelectionStats {
    selectedCount: number;
    totalCount: number;
    allChecked: boolean;
    partial: boolean;
}

// ── Component props ──

export interface StatCardsProps {
    stats: RoleStats;
    isLoading?: boolean;
}

export interface PermissionsTabsProps {
    value: PermissionsTab;
    onChange: (value: PermissionsTab) => void;
}

export interface RolesSearchProps {
    value: string;
    onChange: (value: string) => void;
}

export interface RoleCardProps {
    role: Role;
    /** Number of users currently assigned to this role. */
    assignedCount: number;
    /** Total actionable count across the catalog (for "N of M actions"). */
    totalActions: number;
    onEdit: (role: Role) => void;
}

/** Row definitions passed into a permission group card — CRUD resources. */
export interface CrudRowDef {
    key: CrudResourceKey;
    name: string;
    description: string;
}

/** Row definitions passed into a permission group card — capability flags. */
export interface CapRowDef {
    key: CapabilityKey;
    name: string;
    description: string;
}

export interface PermissionGroupCardProps {
    groupId: PermissionGroupId;
    crudRows: CrudRowDef[];
    capRows: CapRowDef[];
    /** Current form values — CRUD resource → mask. */
    permissions: CrudPermissionMap;
    /** Current form values — capability flag → enabled. */
    capabilities: CapabilityMap;
    isSubmitting?: boolean;
    /** Initial collapse state — dialog computes from the role's permission set. */
    defaultOpen?: boolean;
    /** CRUD actions shown but not changeable; `lockedHint` says why. */
    lockedActions?: readonly PermissionActionValue[];
    lockedHint?: string;
    onToggleCrudAction: (resource: CrudResourceKey, action: PermissionActionValue) => void;
    onToggleCrudAll: (resource: CrudResourceKey) => void;
    onToggleCapability: (cap: CapabilityKey) => void;
    onToggleGroup: () => void;
}

export interface RoleFormDialogProps {
    open: boolean;
    /** The role being edited, or null to add a custom one. */
    role: Role | null;
    /** People who have the role. It can only be deleted when there are none. */
    assignedCount?: number;
    isSubmitting: boolean;
    isDeleting?: boolean;
    submitError: ShownError | null;
    onClose: () => void;
    onSubmit: (values: RoleFormValues) => void;
    onDelete?: () => void;
}

// ── Hooks ──

export interface UseRoleSeedResult {
    isSeeding: boolean;
    seedError: ShownError | null;
    /**
     * Resolved organization id for the authenticated user's org-scoped data.
     *
     * Comes from the Firestore profile's `AppUser.organizationId`; falls back
     * to `user.uid` ONLY when the profile doc is confirmed absent (data is
     * `null`). While the profile query is pending (data `undefined`) this is
     * `null` and callers must wait; it is also `null` when logged out.
     */
    orgId: string | null;
}

export interface PermissionsCrudReturn {
    isFormOpen: boolean;
    editTarget: Role | null;
    formError: ShownError | null;
    isSubmitting: boolean;
    isDeleting: boolean;
    openCreateForm: () => void;
    openEditForm: (role: Role) => void;
    closeForm: () => void;
    handleSubmit: (values: RoleFormValues, onSuccess?: () => void) => void;
    /** Deletes the role that is being edited. */
    handleDelete: (onSuccess: () => void) => void;
}
