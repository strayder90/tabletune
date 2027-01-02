import {Grid, MenuItem} from '@mui/material';
import AdminPanelSettingsOutlined from '@mui/icons-material/AdminPanelSettingsOutlined';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';

import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormSwitch from '@modules/app/components/FormSwitch';
import StaffAvatar from '@modules/staff/components/StaffAvatar';
import StaffRoleLabel from '@modules/staff/components/StaffRoleLabel';
import StaffVenuesField from '@modules/staff/components/StaffVenuesField';
import {useStaffForm} from '@modules/staff/hooks/useStaffForm';
import type {CreateStaffDialogProps, StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';
import {getRoleKey} from '@modules/staff/utils/staffRole';
import {useConfirmation} from '@/hooks/useConfirmation';

const ROLES = Object.keys(STAFF_ROLE_LABELS) as StaffRole[];

function CreateStaffDialog({
    open,
    onClose,
    onSubmit,
    isSubmitting,
    submitError,
    venues,
    venuesError,
    customRoles = [],
    unavailableRoles = [],
    staff,
    roleLocked = false,
    activeLocked = false,
    onDelete,
    isDeleting = false,
}: CreateStaffDialogProps): React.JSX.Element {
    const {form, errors, isEditMode, shownStaff, canSubmit, setField, toggleVenue, reset, submit} = useStaffForm({open, staff, onSubmit});
    const deleteConfirmation = useConfirmation(open);
    const fullName = shownStaff ? `${shownStaff.firstName} ${shownStaff.lastName}` : '';

    // The role somebody already has is always listed, or the field would be empty.
    const currentRole = shownStaff && getRoleKey(shownStaff);
    const currentCustomRole = shownStaff?.customRole;
    const isOffered = (key: string) => key === currentRole || !unavailableRoles.includes(key);
    const offeredCustomRoles = [
        ...customRoles.filter(({id}) => isOffered(id)),
        ...(currentCustomRole && !customRoles.some(({id}) => id === currentCustomRole.id) ? [currentCustomRole] : []),
    ];

    const handleClose = () => {
        if (!isSubmitting) onClose();
    };

    const textField = (field: 'firstName' | 'lastName' | 'email' | 'phoneNumber' | 'role') => ({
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
                error={submitError}
                onClose={handleClose}
                onSubmit={submit}
                actions={(
                    <EntityFormActions
                        editing={isEditMode}
                        submitting={isSubmitting}
                        deleting={isDeleting}
                        saveDisabled={isSubmitting || !canSubmit}
                        onClose={handleClose}
                        onReset={isEditMode ? undefined : reset}
                        onDelete={onDelete ? deleteConfirmation.ask : undefined}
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

                <FormField
                    label='Email address'
                    Icon={EmailOutlined}
                    type='email'
                    autoComplete='email'
                    placeholder='name@gmail.com'
                    required
                    {...textField('email')}
                    disabled={isEditMode || isSubmitting}
                    helperText={errors.email ?? (isEditMode ? 'This is the login address. It can\'t be changed here.'
                        : 'An email will be sent to this address so the employee can set their password and access TableTune.')}
                />

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        <FormField label='Phone Number' Icon={PhoneOutlined} type='tel' placeholder='Enter number...' {...textField('phoneNumber')} />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <FormField select name='role' label='Role' Icon={AdminPanelSettingsOutlined} required {...textField('role')} {...(roleLocked ? {disabled: true} : {})}>
                            {ROLES
                                // Owner cannot be assigned here; it is listed only so an owner's own role shows.
                                .filter((role) => isOffered(role) && (role !== 'venue_owner' || shownStaff?.role === 'venue_owner'))
                                .map((role) => (
                                    <MenuItem key={role} value={role}>
                                        <StaffRoleLabel role={role} />
                                    </MenuItem>
                                ))}
                            {offeredCustomRoles.map((customRole) => (
                                <MenuItem key={customRole.id} value={customRole.id}>
                                    <StaffRoleLabel customRole={customRole} />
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

                <FormSwitch
                    title='Active'
                    description={activeLocked ? 'This account can\'t be turned off.' : 'Allow this user to access the system.'}
                    Icon={BoltOutlined}
                    checked={form.isActive}
                    disabled={isSubmitting || (activeLocked && form.isActive)}
                    onChange={(checked) => setField('isActive', checked)}
                />
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleteConfirmation.isOpen}
                title='Delete User?'
                deleting={isDeleting}
                onClose={deleteConfirmation.close}
                onConfirm={() => {
                    onDelete?.();
                    deleteConfirmation.close();
                }}
            >
                Are you sure you want to delete user {fullName}?
            </ConfirmDeleteDialog>
        </>
    );
}

export default CreateStaffDialog;
