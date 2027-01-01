import type {ShownError} from '@utils/errors/types';

// super_admin excluded from form — system-level role, not assignable via onboarding
export type StaffRole = 'venue_owner' | 'manager' | 'hostess' | 'staff';

export type StaffStatus = 'active' | 'pending' | 'disabled';

/** A role the owner added. Whoever has it is stored as `staff` with this role's id, so the id decides what they can do. */
export interface CustomRole {
    id: string;
    name: string;
}

export interface StaffMember {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string | null;
    role: StaffRole;
    roleId?: string;
    customRole?: CustomRole;
    organizationId: string;
    venueIds: string[];
    venueNames?: string[];
    status: StaffStatus;
    createdAt: string;
    updatedAt: string;
    createdBy: string;
    updatedBy: string;
}

export interface CreateStaffInput {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phoneNumber: string | null;
    role: StaffRole;
    /** Set for a custom role. */
    roleId?: string;
    venueIds: string[];
    isActive: boolean;
}

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
    venue_owner: 'Venue Owner',
    manager: 'Manager',
    hostess: 'Hostess',
    staff: 'Staff',
};

export const STAFF_STATUS_LABELS: Record<StaffStatus, string> = {
    active: 'Active',
    pending: 'Pending',
    disabled: 'Disabled',
};

export interface CreateStaffDialogProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (_data: CreateStaffInput) => void;
    isSubmitting: boolean;
    /** Failed save or deletion. */
    submitError?: ShownError | null;
    venues?: Array<{id: string; name: string}>;
    venuesError?: boolean;
    /** What comes after the @ in a new login. Undefined until it is known. */
    loginDomain: string | undefined;
    loginDomainError?: boolean;
    customRoles?: CustomRole[];
    /** Roles (see `getRoleKey`) that the signed-in person may not give to anybody. */
    unavailableRoles?: readonly string[];
    /** Existing staff data for edit mode. Omit for create mode. */
    staff?: StaffMember;
    /** Shows the role without letting it change: only the owner may change their own. */
    roleLocked?: boolean;
    /** Own account and the main owner: nobody may switch these off. */
    activeLocked?: boolean;
    onDelete?: () => void;
    isDeleting?: boolean;
}

export interface StaffSearchProps {
    value: string;
    onChange: (_value: string) => void;
}

export interface StaffFiltersProps {
    searchValue: string;
    onSearchChange: (_value: string) => void;
    /** A `StaffRole`, the id of a custom role, or '' for all. */
    roleFilter: string;
    onRoleFilterChange: (_role: string) => void;
    customRoles?: CustomRole[];
    venueFilter: string;
    onVenueFilterChange: (_venueId: string) => void;
    venues: Array<{id: string; name: string}>;
    onAddUser?: () => void;
    /** Hide both Add User actions when the bar is mounted inside the mobile filter sheet. Defaults to true. */
    showAddUser?: boolean;
    /** Mobile sheet only: place Venue and Role inline in one row as native OS/touch pickers with compact tokens. Defaults to false. */
    sheetMode?: boolean;
}

export interface StaffTableProps {
    staff: StaffMember[];
    onEditStaff?: (member: StaffMember) => void;
    /** False hides the edit button of a row, such as the owner's for anybody but an owner. */
    canEditStaff?: (member: StaffMember) => boolean;
    onViewDetails?: (member: StaffMember) => void;
}

export interface StaffPageHeaderProps {
    staffCount: number;
    onAddUser: () => void;
}
