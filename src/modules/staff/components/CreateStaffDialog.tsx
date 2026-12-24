import {useEffect, useState} from 'react';
import {Grid, MenuItem, Switch} from '@mui/material';
import {
    AdminPanelSettingsOutlined,
    BoltOutlined,
    EmailOutlined,
    LockOutlined,
    PersonOutlined,
    PhoneOutlined,
} from '@mui/icons-material';

import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormSection from '@modules/app/components/FormSection';
import StaffAvatar from '@modules/staff/components/StaffAvatar';
import StaffRoleLabel from '@modules/staff/components/StaffRoleLabel';
import StaffVenuesField from '@modules/staff/components/StaffVenuesField';
import {useStaffForm} from '@modules/staff/hooks/useStaffForm';
import type {CreateStaffDialogProps, StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';

const ROLES = Object.keys(STAFF_ROLE_LABELS) as StaffRole[];

function CreateStaffDialog({
    open,
    onClose,
    onSubmit,
    isSubmitting,
    venues,
    venuesError,
    staff,
    onDelete,
    isDeleting = false,
}: CreateStaffDialogProps): React.JSX.Element {
    const {form, errors, isEditMode, shownStaff, canSubmit, setField, toggleVenue, reset, submit} = useStaffForm({open, staff, onSubmit});
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const fullName = shownStaff ? `${shownStaff.firstName} ${shownStaff.lastName}` : '';

    useEffect(() => {
        if (!open) setConfirmDeleteOpen(false);
    }, [open]);

    const handleClose = () => {
        if (!isSubmitting) onClose();
    };

    const textField = (field: 'firstName' | 'lastName' | 'email' | 'password' | 'phoneNumber' | 'role') => ({
        value: form[field],
        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setField(field, e.target.value),
        disabled: isSubmitting,
        error: Boolean(errors[field]),
        helperText: errors[field],
    });

    return (
        <>
            <FormDialog
                open={open}
                title={isEditMode ? 'Edit User' : 'Create New User'}
                description={isEditMode ? `Update details for ${fullName}.` : 'Add members and assign them to your venues.'}
                avatar={<StaffAvatar firstName={shownStaff?.firstName} lastName={shownStaff?.lastName} />}
                busy={isSubmitting || isDeleting}
                closeDisabled={isSubmitting}
                onClose={handleClose}
                onSubmit={submit}
                actions={(
                    <EntityFormActions
                        prominent
                        editing={isEditMode}
                        submitting={isSubmitting}
                        deleting={isDeleting}
                        saveDisabled={isSubmitting || !canSubmit}
                        onClose={handleClose}
                        onReset={reset}
                        onDelete={onDelete ? () => setConfirmDeleteOpen(true) : undefined}
                    />
                )}
            >
                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        <FormField label='First Name' Icon={PersonOutlined} required autoFocus {...textField('firstName')} />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <FormField label='Last Name' Icon={PersonOutlined} required {...textField('lastName')} />
                    </Grid>
                </Grid>

                <FormField label='Email' Icon={EmailOutlined} required {...textField('email')} />

                {!isEditMode && (
                    // Inside a form, browsers would otherwise offer the signed-in user's own password.
                    <FormField label='Password' Icon={LockOutlined} type='password' autoComplete='new-password' required {...textField('password')} />
                )}

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        <FormField label='Phone Number' Icon={PhoneOutlined} type='tel' placeholder='Enter number...' {...textField('phoneNumber')} />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <FormField select name='role' label='Role' Icon={AdminPanelSettingsOutlined} required {...textField('role')}>
                            {ROLES
                                // Owner cannot be assigned here; it is listed only so an owner's own role shows.
                                .filter((role) => role !== 'venue_owner' || shownStaff?.role === 'venue_owner')
                                .map((role) => (
                                    <MenuItem key={role} value={role}>
                                        <StaffRoleLabel role={role} />
                                    </MenuItem>
                                ))}
                        </FormField>
                    </Grid>
                </Grid>

                <StaffVenuesField
                    venues={venues}
                    venuesError={venuesError}
                    selectedIds={form.venueIds}
                    error={errors.venueIds}
                    disabled={isSubmitting}
                    onToggle={toggleVenue}
                />

                <FormSection
                    title='Active'
                    description='Allow this user to access the system.'
                    Icon={BoltOutlined}
                    action={(
                        <Switch
                            checked={form.isActive}
                            onChange={(_e, checked) => setField('isActive', checked)}
                            disabled={isSubmitting}
                            slotProps={{input: {'aria-label': 'Active'}}}
                        />
                    )}
                />
            </FormDialog>

            <ConfirmDeleteDialog
                open={open && confirmDeleteOpen}
                title='Delete User?'
                deleting={isDeleting}
                onClose={() => setConfirmDeleteOpen(false)}
                onConfirm={() => {
                    onDelete?.();
                    setConfirmDeleteOpen(false);
                }}
            >
                Are you sure you want to delete user {fullName}?
            </ConfirmDeleteDialog>
        </>
    );
}

export default CreateStaffDialog;
