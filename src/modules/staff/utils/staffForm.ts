import {z} from 'zod';

import {MIN_PASSWORD_LENGTH} from '@/constants/password';
import type {CreateStaffInput, StaffMember} from '@modules/staff/types';
import {normalizePhoneNumber} from '@modules/staff/utils/phoneNumber';
import {getRoleKey, toRoleAssignment} from '@modules/staff/utils/staffRole';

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

/** The whole address for what was typed: usually only the name, but somebody may type the ending too. */
export function toLoginAddress(typed: string, loginDomain: string): string {
    const text = typed.trim().toLowerCase();
    const ending = `@${loginDomain}`;

    return `${text.endsWith(ending) ? text.slice(0, -ending.length) : text}${ending}`;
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
// Password and email intentionally excluded: an edit can change neither.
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

export function validateForm(state: StaffFormState, isEditMode: boolean, loginDomain: string): StaffFormErrors {
    const errors: StaffFormErrors = {};

    if (!state.firstName.trim()) {
        errors.firstName = 'First name is required';
    }

    if (!state.lastName.trim()) {
        errors.lastName = 'Last name is required';
    }

    if (!isEditMode) {
        if (!state.email.trim()) {
            errors.email = 'Email is required';
        } else if (!z.email().safeParse(toLoginAddress(state.email, loginDomain)).success) {
            // The login page checks an address the same way, so what passes here can also log in.
            errors.email = 'Use letters, numbers, dots and dashes only, such as maria or maria.k';
        }

        if (!state.password) {
            errors.password = 'Password is required';
        } else if (state.password.length < MIN_PASSWORD_LENGTH) {
            errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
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
        email: staff.email,
        password: '',
        phoneNumber: staff.phoneNumber ?? '',
        role: getRoleKey(staff),
        venueIds: staff.venueIds ?? [],
        isActive: staff.status === 'active',
    };
}

/** Builds the payload from a form that passed `validateForm`. An edit keeps the address it has. */
export function toCreateStaffInput(form: StaffFormState, isEditMode: boolean, loginDomain: string): CreateStaffInput {
    return {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: isEditMode ? form.email : toLoginAddress(form.email, loginDomain),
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
