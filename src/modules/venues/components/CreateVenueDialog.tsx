import {useLayoutEffect, useMemo, useState} from 'react';
import {
    Autocomplete,
    Box,
    Button,
    Collapse,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    FormControl,
    FormHelperText,
    FormControlLabel,
    IconButton,
    InputLabel,
    LinearProgress,
    MenuItem,
    Select,
    Stack,
    Switch,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import {Close as CloseIcon, ExpandMore as ExpandMoreIcon, InfoOutlined} from '@mui/icons-material';

import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialogTitle from '@modules/app/components/FormDialogTitle';
import {dialogSlotProps} from '@constants';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import {createVenueSchema} from '@modules/venues/forms/createVenueSchema';
import {useCreateVenueForm} from '@modules/venues/hooks/useCreateVenueForm';
import VenueServiceHoursFields from '@modules/venues/components/VenueServiceHoursFields';
import {defaultServiceHours, resolveVenueTimeZone} from '@/utils/venue-time';
import {filterVenueTimeZones, getDefaultVenueTimeZone, getVenueTimeZoneOptions} from '@/utils/venue-timezones';
import type {Venue} from '@/types/firestore';
import {FloorCountField} from '@/components/FloorCountField';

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
    const [hoursExpanded, setHoursExpanded] = useState(false);
    const {
        register,
        handleSubmit,
        formState: {errors, isDirty},
        reset,
        setValue,
        watch,
    } = useCreateVenueForm();
    const timeZone = watch('timeZone');
    const timeZoneOptions = useMemo(() => getVenueTimeZoneOptions(timeZone), [timeZone]);

    // Reset and pre-fill when opening — useLayoutEffect avoids flash of stale data
    useLayoutEffect(() => {
        if (open) {
            setHoursExpanded(false);

            if (venue) {
                const zone = resolveVenueTimeZone(venue.timeZone);

                reset({
                    name: venue.name,
                    type: venue.type,
                    address: venue.address,
                    active: venue.active,
                    dayToDayBusiness: venue.dayToDayBusiness ?? false,
                    defaultFloorCount: venue.defaultFloorCount ?? 1,
                    timeZone: zone.isFallback ? getDefaultVenueTimeZone() : zone.timeZone,
                    serviceHours: venue.serviceHours ?? defaultServiceHours(),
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
    const missingDefaults = Boolean(venue && (resolveVenueTimeZone(venue.timeZone).isFallback || !venue.serviceHours));
    const saveDisabled = isEditMode ? (!isDirty && !missingDefaults) || !formIsValid || isSubmitting : !formIsValid || isSubmitting;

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
            <Box component='form' onSubmit={handleSubmit(handleFormSubmit)} noValidate
                sx={{display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden'}}>
                <DialogContent role='region' aria-label='Venue form fields' tabIndex={0}
                    sx={{px: 1.5, py: 1, overflowY: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': {display: 'none'}}}>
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
                                {/* Keep a saved legacy value displayable without offering it as a choice. */}
                                {watch('type') === 'other' && (
                                    <MenuItem value='other' disabled sx={{display: 'none'}}>Other</MenuItem>
                                )}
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

                            <Stack spacing={1}>
                                <Autocomplete
                                    options={timeZoneOptions}
                                    filterOptions={(zones, {inputValue}) => filterVenueTimeZones(zones, inputValue)}
                                    value={timeZone || ''}
                                    disableClearable
                                    disabled={isSubmitting}
                                    onChange={(_, zone) => setValue('timeZone', zone, {shouldDirty: true, shouldValidate: true})}
                                    renderInput={(params) => (
                                        <TextField {...params} label='Venue timezone' placeholder='Search city or timezone' size='small'
                                            error={!!errors.timeZone}
                                            helperText={errors.timeZone?.message ?? 'Timezone for working days'} />
                                    )}
                                />
                                <FloorCountField label='Floors' labelVariant='body1' value={watch('defaultFloorCount') ?? 1}
                                    disabled={isSubmitting} onChange={(count) => setValue('defaultFloorCount', count, {shouldDirty: true})}/>
                                <FormControlLabel label='Active' labelPlacement='start'
                                    sx={{justifyContent: 'space-between', ml: 0, mr: 0}}
                                    control={<Switch checked={watch('active')} disabled={isSubmitting}
                                        slotProps={{input: {'aria-label': 'Venue active'}}}
                                        onChange={(e) => setValue('active', e.target.checked, {shouldDirty: true})} />} />
                                <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                                    <Stack direction='row' sx={{alignItems: 'center', gap: 0.5}}>
                                        <Typography variant='body2'>Day to day operations</Typography>
                                        <Tooltip title='Recommended for Restaurants, Lounges, Bars etc...' placement='top-end' arrow>
                                        <IconButton size='small' aria-label='About day to day operations'><InfoOutlined fontSize='small' /></IconButton>
                                        </Tooltip>
                                    </Stack>
                                    <Switch checked={watch('dayToDayBusiness') ?? false} disabled={isSubmitting}
                                        slotProps={{input: {'aria-label': 'Day to day operations'}}}
                                        onChange={(e) => {
                                            setValue('dayToDayBusiness', e.target.checked, {shouldDirty: true});

                                            if (!e.target.checked) setHoursExpanded(false);
                                        }} />
                                </Stack>
                                {watch('dayToDayBusiness') && <>
                                <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                                    <Typography variant='body2'>Configure working hours</Typography>
                                    <Button type='button' size='small' variant='outlined' disabled={isSubmitting}
                                        aria-expanded={hoursExpanded} aria-controls='venue-working-hours'
                                        endIcon={<ExpandMoreIcon sx={{transform: hoursExpanded ? 'rotate(180deg)' : 'none'}} />}
                                        onClick={() => setHoursExpanded((expanded) => !expanded)}>
                                        Configure
                                    </Button>
                                </Stack>
                                <Collapse in={hoursExpanded} unmountOnExit>
                                    <Box id='venue-working-hours'>
                                        <VenueServiceHoursFields value={watch('serviceHours') ?? defaultServiceHours()}
                                            disabled={isSubmitting} onChange={(hours) => setValue('serviceHours', hours, {
                                                shouldDirty: true, shouldValidate: true,
                                            })} />
                                    </Box>
                                </Collapse>
                                </>}
                            </Stack>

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
            </Box>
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
