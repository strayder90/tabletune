import {useLayoutEffect, useState} from 'react';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    FormControl,
    FormHelperText,
    IconButton,
    InputLabel,
    LinearProgress,
    MenuItem,
    Select,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';

import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialogTitle from '@modules/app/components/FormDialogTitle';
import {dialogSlotProps} from '@constants';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import {createVenueSchema} from '@modules/venues/forms/createVenueSchema';
import {useCreateVenueForm} from '@modules/venues/hooks/useCreateVenueForm';
import VenueServiceHoursFields, {emptyServiceHours} from '@modules/venues/components/VenueServiceHoursFields';
import type {Venue} from '@/types/firestore';

export interface CreateVenueDialogProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (_values: CreateVenueFormValues) => void;
    isSubmitting: boolean;
    submitError: string | null;
    /** Existing venue data for edit mode. Omit for create mode. */
    venue?: Venue;
    onDelete?: () => void;
    isDeleting?: boolean;
}

const VENUE_TYPE_OPTIONS: Array<{value: string; label: string}> = [
    {value: 'nightclub', label: 'Nightclub'},
    {value: 'restaurant', label: 'Restaurant'},
    {value: 'catering', label: 'Catering'},
    {value: 'bar', label: 'Bar'},
    {value: 'lounge', label: 'Lounge'},
    {value: 'other', label: 'Other'},
];

function CreateVenueDialog({
    open,
    onClose,
    onSubmit,
    isSubmitting,
    submitError,
    venue,
    onDelete,
    isDeleting,
}: CreateVenueDialogProps): React.JSX.Element {
    const isEditMode = Boolean(venue);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
    const {
        register,
        handleSubmit,
        formState: {errors, isDirty},
        reset,
        setValue,
        watch,
    } = useCreateVenueForm();

    // Reset and pre-fill when opening — useLayoutEffect avoids flash of stale data
    useLayoutEffect(() => {
        if (open) {
            if (venue) {
                reset({
                    name: venue.name,
                    type: venue.type,
                    address: venue.address,
                    active: venue.active,
                    timeZone: venue.timeZone,
                    serviceHours: venue.serviceHours,
                });
            } else {
                reset();
            }
        }
    }, [open, venue, reset]);

    function handleClose(): void {
        if (!isSubmitting) {
            reset();
            onClose();
        }
    }

    function handleFormSubmit(data: CreateVenueFormValues): void {
        onSubmit(data);
    }

    const formIsValid = createVenueSchema.safeParse(watch()).success;
    const saveDisabled = isEditMode ? !isDirty || isSubmitting : !formIsValid || isSubmitting;

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}
        >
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
            <FormDialogTitle
                title={isEditMode ? 'Edit Venue' : 'Create New Venue'}
                description={isEditMode ? `Update details for ${venue?.name}.` : 'Set up a new venue with all the details.'}
                onClose={handleClose}
            />
            <form onSubmit={handleSubmit(handleFormSubmit)} noValidate>
                <DialogContent sx={{px: 1.5, py: 1}}>
                    {/* Submit error — compact */}
                    {submitError ? (
                        <Typography variant='body2' color='error' sx={{mb: 1.5, fontWeight: 600}}>
                            {submitError}
                        </Typography>
                    ) : null}
                    <Stack spacing={1.5}>
                        {/* Name */}
                        <TextField
                            label='Venue Name'
                            {...register('name')}
                            placeholder='e.g. The Ritz Club'
                            fullWidth
                            size='small'
                            required
                            disabled={isSubmitting}
                            error={Boolean(errors.name)}
                            helperText={errors.name?.message}
                            autoFocus
                        />

                        {/* Type — manual onChange avoids MUI9 generic conflict */}
                        <FormControl fullWidth size='small' required error={Boolean(errors.type)}>
                            <InputLabel id='venue-type-label'>Venue Type</InputLabel>
                            <Select
                                labelId='venue-type-label'
                                label='Venue Type'
                                size='small'
                                value={watch('type') as string}
                                onChange={(e) => {
                                    const val = e.target.value as CreateVenueFormValues['type'];
                                    setValue('type', val, {shouldDirty: true});
                                }}
                                name='type'
                                disabled={isSubmitting}
                            >
                                {VENUE_TYPE_OPTIONS.map((option) => (
                                    <MenuItem key={option.value} value={option.value}>
                                        {option.label}
                                    </MenuItem>
                                ))}
                            </Select>
                            {errors.type ? (
                                <FormHelperText>{errors.type.message}</FormHelperText>
                            ) : null}
                        </FormControl>

                        {/* Address */}
                        <TextField
                            label='Address'
                            {...register('address')}
                            placeholder='123 Main Street, City'
                            fullWidth
                            size='small'
                            required
                            disabled={isSubmitting}
                            error={Boolean(errors.address)}
                            helperText={errors.address?.message}
                        />

                            <>
                                <TextField label='Venue timezone' placeholder='Europe/Berlin' fullWidth size='small'
                                    {...register('timeZone')} disabled={isSubmitting}
                                    error={!!errors.timeZone} helperText={errors.timeZone?.message ?? 'IANA timezone for service days'} />
                                <Button onClick={() => setValue('serviceHours', watch('serviceHours') ?? emptyServiceHours(), {
                                    shouldDirty: true, shouldValidate: true,
                                })} disabled={isSubmitting || !!watch('serviceHours')}>
                                    Configure service hours
                                </Button>
                                {watch('serviceHours') && <VenueServiceHoursFields value={watch('serviceHours')}
                                    disabled={isSubmitting} onChange={(hours) => setValue('serviceHours', hours, {
                                        shouldDirty: true, shouldValidate: true,
                                    })} />}
                            </>

                        {/* Active */}
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1}}>
                            <Typography variant='body2'>Active</Typography>
                            <Switch
                                checked={watch('active')}
                                onChange={(e) => setValue('active', e.target.checked, {shouldDirty: true})}
                                disabled={isSubmitting}
                            />
                        </Box>
                    </Stack>
                </DialogContent>
                <EntityFormActions
                editing={isEditMode}
                submitting={isSubmitting}
                deleting={Boolean(isDeleting)}
                saveDisabled={saveDisabled}
                onClose={handleClose}
                onDelete={onDelete ? () => setConfirmDeleteOpen(true) : undefined}
            />
            </form>
            {/* Delete confirmation */}
            <Dialog open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)} maxWidth='xs' fullWidth slotProps={dialogSlotProps}>
                <DialogTitle>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        Delete Venue?
                        <IconButton
                            onClick={() => setConfirmDeleteOpen(false)}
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
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>Are you sure you want to delete this venue?</Typography>
                </DialogContent>
                <DialogActions sx={{
                    px: 3,
                    pb: 2,
                }}>
                    <Button size='small' onClick={() => setConfirmDeleteOpen(false)} variant='outlined'>
                        Cancel
                    </Button>
                    <Button
                        onClick={() => {
                            onDelete?.();
                            setConfirmDeleteOpen(false);
                        }}
                        size='small'
                        variant='outlined'
                        color='error'
                        disabled={isDeleting}
                    >
                        {isDeleting ? 'Deleting...' : 'Delete'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    );
}

export default CreateVenueDialog;
