import {useEffect, useRef, useState} from 'react';

import type {CreateStaffDialogProps, StaffMember} from '@modules/staff/types';
import type {StaffFormErrors, StaffFormState} from '@modules/staff/utils/staffForm';
import {
    computeEditDirty,
    INITIAL_STAFF_FORM,
    isCreateFormComplete,
    toCreateStaffInput,
    toStaffFormState,
    validateForm,
} from '@modules/staff/utils/staffForm';

interface UseStaffFormResult {
    form: StaffFormState;
    errors: StaffFormErrors;
    isEditMode: boolean;
    /** The edited member. Kept while the dialog closes, so its title does not change during the animation. */
    shownStaff: StaffMember | undefined;
    /** Create: every required field is filled in and the ending of the login is known. Edit: something changed. */
    canSubmit: boolean;
    setField: <K extends keyof StaffFormState>(_field: K, _value: StaffFormState[K]) => void;
    toggleVenue: (_venueId: string) => void;
    reset: () => void;
    submit: () => void;
}

/** State of the add/edit user dialog: filling it on open, change tracking, validation and the payload. */
export function useStaffForm({
    open, staff, loginDomain, onSubmit,
}: Pick<CreateStaffDialogProps, 'open' | 'staff' | 'loginDomain' | 'onSubmit'>): UseStaffFormResult {
    const [editStaff, setEditStaff] = useState<StaffMember | undefined>(undefined);
    const [form, setForm] = useState<StaffFormState>(INITIAL_STAFF_FORM);
    const [dirtySnapshot, setDirtySnapshot] = useState<StaffFormState | null>(null);
    const [errors, setErrors] = useState<StaffFormErrors>({});

    const shownStaff = editStaff ?? staff;
    const isEditMode = Boolean(shownStaff);

    // StaffPage derives a fresh StaffMember object on every render, so `staff`
    // changes identity when the users query refetches. Filling the form again
    // then would wipe unsaved edits, so the target's id decides instead.
    const prevStaffIdRef = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (!open) {
            prevStaffIdRef.current = undefined;

            return;
        }

        const id = staff?.id;

        if (id && id === prevStaffIdRef.current) return;

        prevStaffIdRef.current = id;
        setEditStaff(staff);
        setForm(staff ? toStaffFormState(staff) : INITIAL_STAFF_FORM);
        setDirtySnapshot(staff ? toStaffFormState(staff) : null);
        setErrors({});
    }, [open, staff]);

    const clearError = (field: keyof StaffFormState) => {
        setErrors((prev) => ({...prev, [field]: undefined}));
    };

    return {
        form,
        errors,
        isEditMode,
        shownStaff,
        canSubmit: isEditMode ? computeEditDirty(dirtySnapshot, form, isEditMode) : Boolean(loginDomain) && isCreateFormComplete(form),
        setField: (field, value) => {
            setForm((prev) => ({...prev, [field]: value}));
            clearError(field);
        },
        toggleVenue: (venueId) => {
            setForm((prev) => ({
                ...prev,
                venueIds: prev.venueIds.includes(venueId)
                    ? prev.venueIds.filter((id) => id !== venueId)
                    : [...prev.venueIds, venueId],
            }));
            clearError('venueIds');
        },
        reset: () => {
            setForm(editStaff ? toStaffFormState(editStaff) : INITIAL_STAFF_FORM);
            setErrors({});
        },
        submit: () => {
            // An edit never touches the address, so it does not need the ending.
            const validationErrors = validateForm(form, isEditMode, loginDomain ?? '');
            setErrors(validationErrors);

            if (Object.keys(validationErrors).length > 0) return;

            onSubmit(toCreateStaffInput(form, isEditMode, loginDomain ?? ''));
        },
    };
}
