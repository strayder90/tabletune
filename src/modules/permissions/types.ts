import type {Permission, PermissionGroupId, Role} from '@/types/firestore';
import type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';

// Re-exported so components consume the form values type from the module root.
export type {RoleFormValues} from '@/modules/permissions/forms/roleFormSchema';

// ── Tabs ──

export type PermissionsTab = 'roles' | 'permissions';

// ── Derived stats ──

export interface RoleStats {
    totalRoles: number;
    systemRoles: number;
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
    /** Total permission count across the catalog (for "N of M permissions"). */
    totalPermissions: number;
    onEdit: (role: Role) => void;
}

export interface PermissionGroupCardProps {
    groupId: PermissionGroupId;
    label: string;
    permissions: Array<Pick<Permission, 'id' | 'name' | 'description'>>;
    checkedIds: string[];
    isSubmitting?: boolean;
    /** Initial collapse state — dialog computes from role's permission set. */
    defaultOpen?: boolean;
    onTogglePermission: (permissionId: string) => void;
    onToggleGroup: () => void;
}

export interface RoleFormDialogProps {
    open: boolean;
    /** `null` = create mode, `Role` = edit mode. */
    role: Role | null;
    permissions: Permission[];
    isSubmitting: boolean;
    isDeleting?: boolean;
    submitError: string | null;
    onClose: () => void;
    onSubmit: (values: RoleFormValues) => void;
    /** Reset to defaults — system roles only. */
    onReset?: () => void;
    /** Delete role — custom roles only. */
    onDelete?: () => void;
}

export type DeleteRoleMode = 'confirm' | 'assigned' | 'self' | 'checking' | 'unavailable';

export interface DeleteRoleDialogProps {
    open: boolean;
    roleName: string;
    mode: DeleteRoleMode;
    assignedCount: number;
    isSubmitting: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export interface ResetRoleDialogProps {
    open: boolean;
    roleName: string;
    isSubmitting: boolean;
    onClose: () => void;
    onConfirm: () => void;
}

export interface PermissionCatalogTabProps {
    permissions: Permission[];
    isLoading?: boolean;
}

// ── Hooks ──

export interface UseRoleSeedResult {
    isSeeding: boolean;
    seedError: string | null;
}

export interface PermissionsCrudReturn {
    isFormOpen: boolean;
    editTarget: Role | null;
    formError: string | null;
    isSubmitting: boolean;
    openCreateForm: () => void;
    openEditForm: (role: Role) => void;
    closeForm: () => void;
    handleSubmit: (values: RoleFormValues, onSuccess?: () => void) => void;
    deleteTarget: Role | null;
    deleteMode: DeleteRoleMode | null;
    assignedDeleteCount: number;
    openDeleteDialog: (role: Role) => void;
    closeDeleteDialog: () => void;
    handleDeleteConfirm: (onSuccess?: () => void) => void;
    isDeleting: boolean;
    resetTarget: Role | null;
    openResetDialog: (role: Role) => void;
    closeResetDialog: () => void;
    handleResetConfirm: (onSuccess?: () => void) => void;
    isResetting: boolean;
    mutationError: string | null;
    clearMutationError: () => void;
}
