import {useLayoutEffect, useState} from 'react';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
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
import {Delete as DeleteIcon, Refresh as RefreshIcon} from '@mui/icons-material';

import {dialogSlotProps} from '@constants';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import {createVenueSchema} from '@modules/venues/forms/createVenueSchema';
import {useCreateVenueForm} from '@modules/venues/hooks/useCreateVenueForm';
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
            maxWidth='sm'
            fullWidth
            slotProps={dialogSlotProps}
        >
            <DialogTitle
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 3,
                    pb: 1.5,
                }}
            >
                {isEditMode ? 'Edit Venue' : 'New Venue'}
                {isEditMode && onDelete && (
                    <Button
                        onClick={() => setConfirmDeleteOpen(true)}
                        variant='outlined'
                        color='error'
                        disabled={isDeleting || isSubmitting}
                        startIcon={<DeleteIcon sx={{fontSize: 16}} />}
                        sx={{
                            display: {xs: 'inline-flex', md: 'none'},
                            minHeight: 30,
                            fontWeight: 600,
                            fontSize: '0.7rem',
                            letterSpacing: '0.5px',
                            borderRadius: 1.5,
                            textTransform: 'uppercase' as const,
                            py: 0.5,
                            px: 1.5,
                        }}
                    >
                        Remove
                    </Button>
                )}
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
            <form onSubmit={handleSubmit(handleFormSubmit)} noValidate style={{width: '100%', position: 'relative'}}>
                <DialogContent>
                    {/* Submit error — prominent at top */}
                    {submitError ? (
                        <Alert
                            severity='error'
                            action={
                                <IconButton
                                    size='small'
                                    color='inherit'
                                    onClick={() => handleSubmit(handleFormSubmit)()}
                                    disabled={isSubmitting}
                                    sx={{mr: -0.5}}
                                >
                                    <RefreshIcon fontSize='small' />
                                </IconButton>
                            }
                            sx={{mb: 2}}
                        >
                            <Box sx={{display: 'flex', flexDirection: 'column', gap: 0.5}}>
                                <Typography variant='body2' sx={{fontWeight: 600}}>
                                    Something went wrong
                                </Typography>
                                <Typography variant='body2' color='inherit' sx={{opacity: 0.9}}>
                                    {submitError}. Please try again later.
                                </Typography>
                            </Box>
                        </Alert>
                    ) : null}
                    <Stack spacing={2} sx={{mt: 1}}>
                        {/* Name */}
                        <TextField
                            label='Venue Name'
                            {...register('name')}
                            placeholder='e.g. The Ritz Club'
                            fullWidth
                            required
                            disabled={isSubmitting}
                            error={Boolean(errors.name)}
                            helperText={errors.name?.message}
                            autoFocus
                        />

                        {/* Type — manual onChange avoids MUI9 generic conflict */}
                        <FormControl fullWidth required error={Boolean(errors.type)}>
                            <InputLabel id='venue-type-label'>Venue Type</InputLabel>
                            <Select
                                labelId='venue-type-label'
                                label='Venue Type'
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
                            required
                            disabled={isSubmitting}
                            error={Boolean(errors.address)}
                            helperText={errors.address?.message}
                        />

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
                <DialogActions
                    sx={{
                        justifyContent: {xs: 'flex-end', md: isEditMode ? 'space-between' : 'flex-end'},
                        px: 3,
                        pb: 2,
                        pt: 1.5,
                        borderTop: '1px solid',
                        borderColor: 'rgba(255, 255, 255, 0.22)',
                    }}
                >
                    {isEditMode && onDelete ? (
                        <Button
                            onClick={() => setConfirmDeleteOpen(true)}
                            variant='outlined'
                            color='error'
                            size='small'
                            disabled={isDeleting || isSubmitting}
                            startIcon={<DeleteIcon />}
                            sx={{display: {xs: 'none', md: 'inline-flex'}}}
                        >
                            {isDeleting ? 'Deleting...' : 'Delete Venue'}
                        </Button>
                    ) : (
                        <Box />
                    )}
                    <Box sx={{display: 'flex', gap: 1}}>
                        <Button size='small' onClick={handleClose} variant='outlined' disabled={isSubmitting}>
                            Cancel
                        </Button>
                        <Button
                            type='submit'
                            size='small'
                            variant='contained'
                            disabled={saveDisabled}
                        >
                            {isSubmitting
                                ? 'Saving...'
                                : isEditMode ? 'Save' : 'Create'}
                        </Button>
                    </Box>
                </DialogActions>
            </form>
            {/* Delete confirmation */}
            <Dialog open={confirmDeleteOpen} onClose={() => setConfirmDeleteOpen(false)} maxWidth='xs' slotProps={dialogSlotProps}>
                <DialogTitle>Delete Venue</DialogTitle>
                <DialogContent>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>Are you sure you want to delete this venue?</Typography>
                </DialogContent>
                <DialogActions sx={{
                    px: 3,
                    pb: 2,
                    pt: 1.5,
                    borderTop: '1px solid',
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                }}>
                    <Button size='small' onClick={() => setConfirmDeleteOpen(false)} variant='outlined'>
                        No
                    </Button>
                    <Button
                        onClick={() => {
                            onDelete?.();
                            setConfirmDeleteOpen(false);
                        }}
                        size='small'
                        variant='contained'
                        color='error'
                        disabled={isDeleting}
                    >
                        {isDeleting ? 'Deleting...' : 'Yes'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    );
}

export default CreateVenueDialog;
