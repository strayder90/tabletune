// super_admin excluded from form — system-level role, not assignable via onboarding
export type StaffRole = 'venue_owner' | 'manager' | 'hostess' | 'staff';

export type StaffStatus = 'active' | 'pending' | 'disabled';

export interface StaffMember {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string | null;
    role: StaffRole;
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
    venues?: Array<{id: string; name: string}>;
    venuesError?: boolean;
    /** Existing staff data for edit mode. Omit for create mode. */
    staff?: StaffMember;
    /** Shows the role without letting it change: only the owner may change their own. */
    roleLocked?: boolean;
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
    roleFilter: StaffRole | '';
    onRoleFilterChange: (_role: StaffRole | '') => void;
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
