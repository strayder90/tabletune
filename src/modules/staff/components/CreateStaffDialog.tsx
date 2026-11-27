import {useCallback, useEffect, useRef, useState} from 'react';
import {
    Box,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    Grid,
    IconButton,
    LinearProgress,
    MenuItem,
    Paper,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import type {CreateStaffDialogProps, CreateStaffInput, StaffMember, StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {normalizePhoneNumber} from '@modules/staff/utils/phoneNumber';

interface FormState {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    phoneNumber: string;
    role: StaffRole | '';
    venueIds: string[];
    isActive: boolean;
}

interface FormErrors {
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
    role?: string;
    venueIds?: string;
    isActive?: string;
}

const INITIAL_FORM: FormState = {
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
export const EDIT_DIRTY_FIELDS: ReadonlyArray<keyof FormState> = [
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
    snapshot: FormState | null,
    form: FormState,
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

export function validateForm(state: FormState, isEditMode: boolean): FormErrors {
    const errors: FormErrors = {};

    if (!state.firstName.trim()) {
        errors.firstName = 'First name is required';
    }

    if (!state.lastName.trim()) {
        errors.lastName = 'Last name is required';
    }

    if (!state.email.trim()) {
        errors.email = 'Email is required';
    } else if (!/^[a-zA-Z0-9._%+-]+$/.test(state.email.trim())) {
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

function CreateStaffDialog({
    open,
    onClose,
    onSubmit,
    isSubmitting,
    venues,
    venuesError,
    staff,
    onDelete,
    isDeleting,
}: CreateStaffDialogProps): React.JSX.Element {
    const [editStaff, setEditStaff] = useState<StaffMember | undefined>(undefined);
    const isEditMode = Boolean(editStaff || staff);
    const showStaff = editStaff ?? staff;
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const [form, setForm] = useState<FormState>(INITIAL_FORM);
    const [dirtySnapshot, setDirtySnapshot] = useState<FormState | null>(null);

    // Presence-based gating for create mode: Create stays disabled until all
    // required fields are non-empty. Format errors (email regex, password
    // length) still surface on submit. Enabled by default (isActive), so not gated.
    const isCreateFormComplete = Boolean(
        form.firstName.trim() &&
        form.lastName.trim() &&
        form.email.trim() &&
        form.password &&
        form.role &&
        form.venueIds.length > 0
    );
    const isCreateDisabled = !isEditMode && !isCreateFormComplete;
    const isEditDirty = computeEditDirty(dirtySnapshot, form, isEditMode);

    const [errors, setErrors] = useState<FormErrors>({});
    const [touched, setTouched] = useState(false);

    // Target-id guard against open-effect clobbering. StaffPage derives a FRESH
    // StaffMember object on every render (staffMembers.find(...) inside a memo
    // rebuilt on users refetch), so `staff` identity changes even when the edited
    // target is identical. Re-running population on identity-only changes would
    // wipe unsaved edits AND re-lock Save (silent edit loss). Keying off the
    // stable target id — not the object identity — skips those spurious runs.
    // Reset on close so a reopen of the same staff re-populates from scratch.
    const prevStaffIdRef = useRef<string | undefined>(undefined);

    useEffect(() => {
        if (!open) {
            prevStaffIdRef.current = undefined;

            return;
        }

        const id = staff?.id;

        // Same target mid-edit (e.g. users-query refetch → new object, same id):
        // do NOT clobber the in-progress form or snapshot capture.
        if (id && id === prevStaffIdRef.current) return;

        prevStaffIdRef.current = id;

        if (open) {
            setEditStaff(staff);

            if (staff) {
                const emailLocal = staff.email.replace('@luminus.org', '');
                setForm({
                    firstName: staff.firstName,
                    lastName: staff.lastName,
                    email: emailLocal,
                    password: '',
                    phoneNumber: staff.phoneNumber ?? '',
                    role: staff.role,
                    venueIds: staff.venueIds ?? [],
                    isActive: staff.status === 'active',
                });
                setDirtySnapshot({
                    firstName: staff.firstName,
                    lastName: staff.lastName,
                    email: emailLocal,
                    password: '',
                    phoneNumber: staff.phoneNumber ?? '',
                    role: staff.role,
                    venueIds: staff.venueIds ?? [],
                    isActive: staff.status === 'active',
                });
            } else {
                setForm(INITIAL_FORM);
                setDirtySnapshot(null);
            }
            setErrors({});
            setTouched(false);
            setConfirmDeleteOpen(false);
        }
    }, [open, staff]);

    const handleFieldChange = useCallback(
        (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setForm((prev) => ({...prev, [field]: e.target.value}));

            if (touched) {
                setErrors((prev) => {
                    const next = {...prev};
                    delete next[field as keyof FormErrors];

                    return next;
                });
            }
        },
        [touched]
    );

    const handleSelectChange = useCallback(
        (field: keyof FormState) => (e: {target: {value: unknown}}) => {
            setForm((prev) => ({...prev, [field]: e.target.value as string}));

            if (touched) {
                setErrors((prev) => {
                    const next = {...prev};
                    delete next[field as keyof FormErrors];

                    return next;
                });
            }
        },
        [touched]
    );

    const handleVenueToggle = useCallback(
        (venueId: string) => {
            setForm((prev) => ({
                ...prev,
                venueIds: prev.venueIds.includes(venueId)
                    ? prev.venueIds.filter((id) => id !== venueId)
                    : [...prev.venueIds, venueId],
            }));

            if (touched) {
                setErrors((prev) => {
                    const next = {...prev};
                    delete next.venueIds;

                    return next;
                });
            }
        },
        [touched]
    );

    const handleClose = useCallback(() => {
        if (!isSubmitting) {
            setErrors({});
            setTouched(false);
            setConfirmDeleteOpen(false);
            onClose();
        }
    }, [isSubmitting, onClose]);

    const handleSwitchChange = useCallback(
        (_e: React.ChangeEvent<HTMLInputElement>, checked: boolean) => {
            setForm((prev) => ({...prev, isActive: checked}));

            if (touched) {
                setErrors((prev) => {
                    const next = {...prev};
                    delete next.isActive;

                    return next;
                });
            }
        },
        [touched]
    );

    const handleReset = useCallback(() => {
        if (editStaff) {
            const emailLocal = editStaff.email.replace('@luminus.org', '');
            setForm({
                firstName: editStaff.firstName,
                lastName: editStaff.lastName,
                email: emailLocal,
                password: '',
                phoneNumber: editStaff.phoneNumber ?? '',
                role: editStaff.role,
                venueIds: editStaff.venueIds ?? [],
                isActive: editStaff.status === 'active',
            });
        } else {
            setForm(INITIAL_FORM);
        }
        setErrors({});
        setTouched(false);
    }, [editStaff]);

    const handleOpenDeleteConfirm = useCallback(() => {
        setConfirmDeleteOpen(true);
    }, []);

    const handleSubmit = useCallback(() => {
        setTouched(true);
        const validationErrors = validateForm(form, isEditMode);

        if (Object.keys(validationErrors).length > 0) {
            setErrors(validationErrors);

            return;
        }

        const fullEmail = `${form.email.trim()}@luminus.org`;
        // Persist venueIds in sorted order — matches computeEditDirty's sorted
        // comparison so reorder never appears dirty and Firestore arrays stay canonical.
        const venueIds = [...form.venueIds].sort();
        const input: CreateStaffInput = {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            email: fullEmail,
            password: form.password,
            phoneNumber: normalizePhoneNumber(form.phoneNumber),
            role: form.role as StaffRole,
            venueIds,
            isActive: form.isActive,
        };

        onSubmit(input);
    }, [form, onSubmit, isEditMode]);

    return (
        <Dialog open={open} onClose={handleClose} maxWidth='sm' fullWidth slotProps={dialogSlotProps} sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}>
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: {xs: 2, sm: 3},
                    pb: {xs: 1, sm: 1.5},
                }}
            >
                <Box>
                    <Typography
                        variant='h5'
                        sx={{
                            fontWeight: 700,
                            fontSize: '1.25rem',
                            letterSpacing: '-0.02em',
                        }}
                    >
                        {isEditMode ? 'Edit User' : 'Create New User'}
                    </Typography>
                    <Typography variant='body2' sx={{mt: '5px', color: 'text.disabled'}}>
                        {isEditMode && showStaff
                            ? `Update details for ${showStaff.firstName} ${showStaff.lastName}.`
                            : 'Add members and assign them to your venues.'}
                    </Typography>
                </Box>
                <IconButton onClick={handleClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                    <CloseIcon />
                </IconButton>
            </DialogTitle>
            {(isSubmitting || isDeleting) && (
                <LinearProgress
                    sx={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        zIndex: 10,
                    }}
                />
            )}
            <DialogContent sx={{px: 1.5, pt: 0.625, pb: 1}}>
                <Stack spacing={2} sx={{mt: 1, '& .MuiTextField-root': {width: '100%'}}}>
                    {/* First Name + Last Name */}
                    <Grid container spacing={1.5}>
                        <Grid size={{xs: 6}}>
                            <TextField
                                label='First Name'
                                value={form.firstName}
                                onChange={handleFieldChange('firstName')}
                                disabled={isSubmitting}
                                fullWidth
                                required
                                size='small'
                                error={Boolean(errors.firstName)}
                                helperText={errors.firstName}
                                autoFocus
                            />
                        </Grid>
                        <Grid size={{xs: 6}}>
                            <TextField
                                label='Last Name'
                                value={form.lastName}
                                onChange={handleFieldChange('lastName')}
                                disabled={isSubmitting}
                                fullWidth
                                required
                                size='small'
                                error={Boolean(errors.lastName)}
                                helperText={errors.lastName}
                            />
                        </Grid>
                    </Grid>

                    {/* Email */}
                    <TextField
                        label='Email'
                        value={form.email}
                        onChange={handleFieldChange('email')}
                        disabled={isSubmitting}
                        fullWidth
                        required
                        size='small'
                        error={Boolean(errors.email)}
                        helperText={errors.email}
                    />

                    {/* Password — only in create mode */}
                    {!isEditMode && (
                        <TextField
                            label='Password'
                            type='password'
                            value={form.password}
                            onChange={handleFieldChange('password')}
                            disabled={isSubmitting}
                            fullWidth
                            required
                            size='small'
                            error={Boolean(errors.password)}
                            helperText={errors.password}
                        />
                    )}

                    {/* Phone Number + Role Select */}
                    <Grid container spacing={1.5}>
                        <Grid size={{xs: 6}}>
                            <TextField
                                label='Phone Number'
                                placeholder='+1 (555) 000-0000'
                                type='tel'
                                value={form.phoneNumber}
                                onChange={handleFieldChange('phoneNumber')}
                                disabled={isSubmitting}
                                size='small'
                                fullWidth
                            />
                        </Grid>
                        <Grid size={{xs: 6}}>
                            <TextField
                                select
                                fullWidth
                                size='small'
                                label='Role'
                                value={form.role}
                                onChange={handleSelectChange('role')}
                                disabled={isSubmitting}
                                required
                                error={Boolean(errors.role)}
                                helperText={errors.role}
                                name='role'
                                slotProps={{
                                    select: {
                                        MenuProps: {
                                            disablePortal: true,
                                            anchorOrigin: {vertical: 'top', horizontal: 'left'},
                                            transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                                        },
                                    },
                                }}
                            >
                                {(Object.keys(STAFF_ROLE_LABELS) as StaffRole[])
                                    .filter((role) => role !== 'venue_owner')
                                    .map((role) => (
                                    <MenuItem key={role} value={role}>
                                        {STAFF_ROLE_LABELS[role]}
                                    </MenuItem>
                                ))}
                            </TextField>
                        </Grid>
                    </Grid>

                    {/* Venues */}
                    <Box>
                        <Typography variant='body2' sx={{fontWeight: 600, mb: 0.5}}>
                            Venues
                        </Typography>
                        <Typography variant='caption' color='text.secondary' sx={{display: 'block', mb: 1}}>
                            Select which venues this user can access.
                        </Typography>
                        {venues && venues.length > 0 ? (
                            <Grid container spacing={1}>
                                {venues.map((venue) => {
                                    const isSelected = form.venueIds.includes(venue.id);

                                    return (
                                        <Grid size={{xs: 12, sm: 6}} key={venue.id}>
                                            <Paper
                                                elevation={0}
                                                role='checkbox'
                                                aria-checked={isSelected}
                                                aria-label={venue.name}
                                                tabIndex={isSubmitting ? -1 : 0}
                                                onClick={() => !isSubmitting && handleVenueToggle(venue.id)}
                                                onKeyDown={(e: React.KeyboardEvent) => {
                                                    if (isSubmitting) return;

                                                    if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        handleVenueToggle(venue.id);
                                                    }
                                                }}
                                                sx={{
                                                    p: 1.25,
                                                    cursor: isSubmitting ? 'default' : 'pointer',
                                                    border: '1px solid',
                                                    borderColor: isSelected ? 'primary.main' : 'divider',
                                                    bgcolor: isSelected ? 'action.hover' : 'background.paper',
                                                    transition: 'border-color 0.15s ease-in-out, background-color 0.15s ease-in-out',
                                                    '&:hover': {
                                                        borderColor: isSelected ? 'primary.main' : 'action.active',
                                                    },
                                                }}
                                            >
                                                <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                                                    <Checkbox
                                                        checked={isSelected}
                                                        size='small'
                                                        disabled={isSubmitting}
                                                        tabIndex={-1}
                                                        sx={{p: 0, pointerEvents: 'none', '&.Mui-checked': {color: 'primary.main'}}}
                                                    />
                                                    <Typography variant='body2' sx={{fontWeight: isSelected ? 600 : 400}}>
                                                        {venue.name}
                                                    </Typography>
                                                </Box>
                                            </Paper>
                                        </Grid>
                                    );
                                })}
                            </Grid>
                        ) : venuesError ? (
                            <Typography variant='body2' color='error'>
                                Couldn&apos;t load venues — try again.
                            </Typography>
                        ) : (
                            <Typography variant='body2' color='text.disabled'>
                                No venues yet — create a venue first.
                            </Typography>
                        )}
                        {errors.venueIds && (
                            <Typography variant='caption' color='error' sx={{mt: 0.5, display: 'block'}}>
                                {errors.venueIds}
                            </Typography>
                        )}
                    </Box>

                    {/* Active toggle */}
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                        <Typography variant='body2'>Active</Typography>
                        <Switch
                            checked={form.isActive}
                            onChange={handleSwitchChange}
                            disabled={isSubmitting}
                        />
                    </Box>
                </Stack>
            </DialogContent>
            <DialogActions
                sx={{
                    justifyContent: {xs: 'stretch', sm: 'flex-end'},
                    px: 1.5,
                    pb: 2,
                    pt: 1.5,
                    borderTop: '1px solid',
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                }}
            >
                <Box sx={{display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'}}}>
                    {isEditMode && onDelete && (
                        <Button
                            onClick={handleOpenDeleteConfirm}
                            variant='outlined'
                            color='error'
                            disabled={isDeleting || isSubmitting}
                            size='small'
                            fullWidth
                        >
                            {isDeleting ? 'Deleting...' : 'Delete'}
                        </Button>
                    )}
                    <Button onClick={handleClose} variant='outlined' disabled={isSubmitting} size='small' fullWidth>
                        Cancel
                    </Button>
                    {!isEditMode && (
                        <Button onClick={handleReset} variant='outlined' color='warning' size='small' fullWidth disabled={isSubmitting}>
                            Reset
                        </Button>
                    )}
                    <Button
                        onClick={handleSubmit}
                        variant='contained'
                        size='small'
                        fullWidth
                        disabled={isSubmitting || isCreateDisabled || (isEditMode && !isEditDirty)}
                    >
                        {isSubmitting ? 'Saving...' : isEditMode ? 'Save' : 'Create'}
                    </Button>
                </Box>
            </DialogActions>

            {/* Delete confirmation */}
            <Dialog
                open={confirmDeleteOpen}
                onClose={() => {
                    if (!isDeleting) setConfirmDeleteOpen(false);
                }}
                maxWidth='xs'
                fullWidth
                slotProps={dialogSlotProps}
            >
                <DialogTitle>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        Delete User?
                        <IconButton
                            onClick={() => {
                                if (!isDeleting) setConfirmDeleteOpen(false);
                            }}
                            size='small'
                            disabled={isDeleting}
                            sx={{color: 'text.disabled'}}
                        >
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <Divider />
                <DialogContent>
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                        Are you sure you want to delete user {showStaff?.firstName} {showStaff?.lastName}?
                    </Typography>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button
                        onClick={() => setConfirmDeleteOpen(false)}
                        variant='outlined'
                        size='small'
                        disabled={isDeleting}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={() => {
                            onDelete?.();
                            setConfirmDeleteOpen(false);
                        }}
                        variant='outlined'
                        color='error'
                        size='small'
                        disabled={isDeleting}
                    >
                        {isDeleting ? 'Deleting...' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    );
}

export default CreateStaffDialog;
