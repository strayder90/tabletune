import type {CreateStaffInput, StaffMember} from '@modules/staff/types';
import {normalizePhoneNumber} from '@modules/staff/utils/phoneNumber';
import {getRoleKey, toRoleAssignment} from '@modules/staff/utils/staffRole';

const EMAIL_DOMAIN = '@luminus.org';
const USERNAME = /^[a-zA-Z0-9._%+-]+$/;
// Only people added here get our domain. An owner has an address of their own, which an edit must keep.
const EMAIL_OR_USERNAME = /^[a-zA-Z0-9._%+-]+(@[a-zA-Z0-9.-]+)?$/;

export interface StaffFormState {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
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
    password: '',
    phoneNumber: '',
    role: '',
    venueIds: [],
    isActive: true,
};

// Fields compared for edit-mode dirty detection.
// Password intentionally excluded — not rendered in edit mode.
export const EDIT_DIRTY_FIELDS: ReadonlyArray<keyof StaffFormState> = [
    'firstName',
    'lastName',
    'email',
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

    if (!state.email.trim()) {
        errors.email = 'Email is required';
    } else if (!(isEditMode ? EMAIL_OR_USERNAME : USERNAME).test(state.email.trim())) {
        errors.email = 'Please enter a valid email username';
    }

    if (!isEditMode) {
        if (!state.password) {
            errors.password = 'Password is required';
        } else if (state.password.length < 8) {
            errors.password = 'Password must be at least 8 characters';
        }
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
        email: staff.email.replace(EMAIL_DOMAIN, ''),
        password: '',
        phoneNumber: staff.phoneNumber ?? '',
        role: getRoleKey(staff),
        venueIds: staff.venueIds ?? [],
        isActive: staff.status === 'active',
    };
}

/** Builds the payload from a form that passed `validateForm`. */
export function toCreateStaffInput(form: StaffFormState): CreateStaffInput {
    return {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.includes('@') ? form.email.trim() : `${form.email.trim()}${EMAIL_DOMAIN}`,
        password: form.password,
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
        form.password &&
        form.role &&
        form.venueIds.length > 0
    );
}
