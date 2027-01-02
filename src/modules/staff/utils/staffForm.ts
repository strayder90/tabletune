import {emailAddress} from '@/utils/emailAddress';
import type {CreateStaffInput, StaffMember} from '@modules/staff/types';
import {normalizePhoneNumber} from '@modules/staff/utils/phoneNumber';
import {getRoleKey, toRoleAssignment} from '@modules/staff/utils/staffRole';

export interface StaffFormState {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
    /** See `getRoleKey`. */
    role: string;
    venueIds: string[];
    isActive: boolean;
}

export type StaffFormErrors = Partial<Record<keyof StaffFormState, string>>;

export const INITIAL_STAFF_FORM: StaffFormState = {
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    role: '',
    venueIds: [],
    isActive: true,
};

// Fields compared for edit-mode dirty detection.
// Email intentionally excluded: an edit cannot change it.
export const EDIT_DIRTY_FIELDS: ReadonlyArray<keyof StaffFormState> = [
    'firstName',
    'lastName',
    'phoneNumber',
    'role',
    'venueIds',
    'isActive',
];

/**
 * Compute whether the edit form has unsaved changes by comparing a snapshot
 * (captured on open) against the current form state.
 *
 * Rationale for manual snapshot-compare instead of RHF formState.isDirty:
 * This dialog uses manual useState snapshot-compare, NOT RHF formState.isDirty
 * (other dialogs may differ). Snapshot-compare keeps create-mode presence-gating
 * untouched — RHF migration would couple both gates and risk create regressions.
 */
export function computeEditDirty(
    snapshot: StaffFormState | null,
    form: StaffFormState,
    isEditMode: boolean
): boolean {
    if (!isEditMode || !snapshot) return false;

    return EDIT_DIRTY_FIELDS.some((field) => {
        const snapshotValue = snapshot[field];
        const formValue = form[field];

        // Array comparison: sort and stringify for stable comparison
        if (Array.isArray(snapshotValue) && Array.isArray(formValue)) {
            return JSON.stringify([...snapshotValue].sort()) !== JSON.stringify([...formValue].sort());
        }

        return snapshotValue !== formValue;
    });
}

export function validateForm(state: StaffFormState, isEditMode: boolean): StaffFormErrors {
    const errors: StaffFormErrors = {};

    if (!state.firstName.trim()) {
        errors.firstName = 'First name is required';
    }

    if (!state.lastName.trim()) {
        errors.lastName = 'Last name is required';
    }

    if (!isEditMode) {
        const email = emailAddress.safeParse(state.email);

        if (!state.email.trim()) errors.email = 'Email is required';
        else if (!email.success) errors.email = email.error.issues[0]!.message;
    }

    if (!state.role) {
        errors.role = 'Role is required';
    }

    if (state.venueIds.length === 0) {
        errors.venueIds = 'At least one venue is required';
    }

    return errors;
}

export function toStaffFormState(staff: StaffMember): StaffFormState {
    return {
        firstName: staff.firstName,
        lastName: staff.lastName,
        email: staff.email,
        phoneNumber: staff.phoneNumber ?? '',
        role: getRoleKey(staff),
        venueIds: staff.venueIds ?? [],
        isActive: staff.status === 'active',
    };
}

/** Builds the payload from a form that passed `validateForm`. An edit keeps the address it has. */
export function toCreateStaffInput(form: StaffFormState, isEditMode: boolean): CreateStaffInput {
    return {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: isEditMode ? form.email : emailAddress.parse(form.email),
        phoneNumber: normalizePhoneNumber(form.phoneNumber),
        ...toRoleAssignment(form.role),
        // Sorted like the comparison in `computeEditDirty`, so a different click order never counts as a change.
        venueIds: [...form.venueIds].sort(),
        isActive: form.isActive,
    };
}

/** Whether every required field is filled in. Format errors only show on submit. */
export function isCreateFormComplete(form: StaffFormState): boolean {
    return Boolean(
        form.firstName.trim() &&
        form.lastName.trim() &&
        form.email.trim() &&
        form.role &&
        form.venueIds.length > 0
    );
}
