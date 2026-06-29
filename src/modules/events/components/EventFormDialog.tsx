import React, {useCallback, useEffect, useRef, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    TextField,
    Typography,
    Radio,
    RadioGroup,
    FormControl,
    FormControlLabel,
    FormHelperText,
    LinearProgress,
    IconButton,
    Grid,
    MenuItem,
} from '@mui/material';
import {Close as CloseIcon, CloudUpload as CloudUploadIcon} from '@mui/icons-material';

import {zodResolver} from '@utils/zodResolver';
import type {EventFormDialogProps} from '@modules/events/types';
import {
    eventFormSchema,
    type EventFormValues,
} from '@modules/events/validation/eventFormSchema';
import {eventToFormValues} from '@modules/events/utils/eventMapper';
import {useFloorMapsByOwner} from '@/hooks/floors.hooks';

const DEFAULT_VALUES: EventFormValues = {
    name: '',
    venueId: '',
    description: '',
    startDate: '',
    startTime: '',
    capacityMin: null,
    capacityMax: null,
    coverImageUrl: '',
    floorMapId: '',
};

function EventFormDialog({
    open,
    event,
    isSubmitting,
    venues,
    onSubmit,
    onClose,
    isDeleting,
    ownerId,
}: EventFormDialogProps): React.JSX.Element {
    const isEditMode = Boolean(event);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const {
        control,
        register,
        handleSubmit: rhfHandleSubmit,
        reset,
        watch,
        formState: {errors, isDirty},
    } = useForm<EventFormValues>({
        resolver: zodResolver(eventFormSchema),
        defaultValues: DEFAULT_VALUES,
    });

    // Reset form when dialog opens/closes or event changes

    useEffect(() => {
        if (open) {
            if (event) {
                reset(eventToFormValues(event));
            } else {
                reset(DEFAULT_VALUES);
            }
        }
    }, [open, event, reset]);

    const [pendingClose, setPendingClose] = useState(false);

    const handleClose = useCallback(() => {
        if (isDirty) {
            setPendingClose(true);
        } else if (!isSubmitting) {
            onClose();
        }
    }, [isDirty, isSubmitting, onClose]);

    const handleConfirmClose = useCallback(() => {
        setPendingClose(false);
        onClose();
    }, [onClose]);

    const handleFormSubmit = useCallback(
        (values: EventFormValues) => {
            onSubmit(values);
        },
        [onSubmit]
    );

    const handleFileSelect = useCallback(
        (e: React.ChangeEvent<HTMLInputElement>, onChange: (value: string) => void) => {
            const file = e.target.files?.[0];

            if (!file) return;

            const reader = new FileReader();
            reader.onload = () => {
                onChange(reader.result as string);
            };
            reader.readAsDataURL(file);
            // Reset input so same file can be re-selected
            e.target.value = '';
        },
        []
    );

    const handleFileDrop = useCallback(
        (e: React.DragEvent, onChange: (value: string) => void) => {
            e.preventDefault();
            const file = e.dataTransfer.files?.[0];

            if (!file) return;

            const reader = new FileReader();
            reader.onload = () => {
                onChange(reader.result as string);
            };
            reader.readAsDataURL(file);
        },
        []
    );

    // Use event's venueId directly for edit mode (avoids watch/reset timing race)
    const formVenueId = watch('venueId');
    const effectiveVenueId = event?.venueId || formVenueId;
    const {
        data: floorMaps = [],
        isLoading: floorMapsLoading,
        isError: floorMapsError,
    } = useFloorMapsByOwner(ownerId, effectiveVenueId);

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}
        >
            {(isSubmitting || isDeleting) && (
                <LinearProgress
                    sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}}
                />
            )}

            <DialogTitle sx={{px: 3, pt: 2.5}}>
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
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
                            {isEditMode ? 'Edit Event' : 'Create New Event'}
                        </Typography>
                        <Typography variant='body2' color='text.secondary' sx={{mt: 0.25}}>
                            {isEditMode
                                ? `Update details for ${event?.name}.`
                                : 'Set up a new event with all the details.'}
                        </Typography>
                    </Box>
                    <IconButton
                        onClick={handleClose}
                        size='small'
                        sx={{color: 'text.disabled'}}
                    >
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>

            <form onSubmit={rhfHandleSubmit(handleFormSubmit)} noValidate>
                <DialogContent sx={{px: 2, py: 2}}>
                    {/* SECTION 1: General */}
                    <Typography
                        variant='subtitle2'
                        sx={{fontWeight: 600, fontSize: '0.8rem', mb: 1.5, color: 'text.secondary'}}
                    >
                        General Information
                    </Typography>
                    <Grid container spacing={1.5} sx={{mb: 1.5}}>
                        <Grid size={{xs: 12, md: 6}}>
                            <TextField
                                label='Event Name'
                                {...register('name')}
                                fullWidth
                                required
                                size='small'
                                error={!!errors.name}
                                helperText={errors.name?.message}
                                autoFocus
                            />
                        </Grid>
                        <Grid size={{xs: 12, md: 6}}>
                            <FormControl fullWidth required size='small' error={!!errors.venueId}>
                                <Controller
                                    name='venueId'
                                    control={control}
                                    render={({field}) => (
                                        <TextField
                                            select
                                            label='Venue'
                                            size='small'
                                            {...field}
                                            fullWidth
                                            error={!!errors.venueId}
                                            helperText={errors.venueId?.message}
                                        >
                                            {venues.map((v) => (
                                                <MenuItem key={v.id} value={v.id}>
                                                    {v.name}
                                                </MenuItem>
                                            ))}
                                        </TextField>
                                    )}
                                />
                            </FormControl>
                        </Grid>
                        <Grid size={{xs: 12}}>
                            <TextField
                                label='Description'
                                {...register('description')}
                                fullWidth
                                multiline
                                rows={2}
                                size='small'
                                error={!!errors.description}
                                helperText={errors.description?.message}
                            />
                        </Grid>
                    </Grid>

                    {/* SECTION 2: Schedule — single date + time */}
                    <Typography
                        variant='subtitle2'
                        sx={{fontWeight: 600, fontSize: '0.8rem', mb: 1.5, color: 'text.secondary'}}
                    >
                        Schedule
                    </Typography>
                    <Grid container spacing={1.5} sx={{mb: 1.5}}>
                        <Grid size={{xs: 12, md: 6}}>
                            <TextField
                                label='Event Date'
                                type='date'
                                {...register('startDate')}
                                fullWidth
                                required
                                size='small'
                                slotProps={{
                                    inputLabel: {shrink: true},
                                    htmlInput: {
                                        placeholder: 'mm/dd/yyyy',
                                    } as Record<string, string>,
                                }}
                                sx={{
                                    '& input': {colorScheme: 'dark'},
                                    '& input[type="date"]::-webkit-calendar-picker-indicator': {
                                        background: 'url(data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%235B8CFF\'%3E%3Cpath d=\'M19 3h-1V1h-2v2H8V1H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zM9 10H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2z\'/%3E%3C/svg%3E) no-repeat center',
                                        backgroundSize: '20px',
                                        cursor: 'pointer',
                                    },
                                }}
                                error={!!errors.startDate}
                                helperText={errors.startDate?.message}
                            />
                        </Grid>
                        <Grid size={{xs: 12, md: 6}}>
                            <TextField
                                label='Event Time'
                                type='time'
                                {...register('startTime')}
                                fullWidth
                                size='small'
                                slotProps={{
                                    inputLabel: {shrink: true},
                                }}
                                sx={{
                                    '& input': {colorScheme: 'dark'},
                                    '& input[type="time"]::-webkit-calendar-picker-indicator': {
                                        background: 'url(data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%235B8CFF\'%3E%3Cpath d=\'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z\'/%3E%3C/svg%3E) no-repeat center',
                                        backgroundSize: '20px',
                                        cursor: 'pointer',
                                    },
                                }}
                            />
                        </Grid>
                    </Grid>

                    {/* SECTION 3: Capacity */}
                    <Typography
                        variant='subtitle2'
                        sx={{fontWeight: 600, fontSize: '0.8rem', mb: 1.5, color: 'text.secondary'}}
                    >
                        Capacity
                    </Typography>
                    <Grid container spacing={1.5} sx={{mb: 1.5}}>
                        <Grid size={{xs: 12, md: 6}}>
                            <TextField
                                label='Min Capacity'
                                type='number'
                                {...register('capacityMin', {valueAsNumber: true})}
                                fullWidth
                                size='small'
                                slotProps={{htmlInput: {min: 0}}}
                                error={!!errors.capacityMin}
                                helperText={errors.capacityMin?.message || 'Optional'}
                            />
                        </Grid>
                        <Grid size={{xs: 12, md: 6}}>
                            <TextField
                                label='Max Capacity'
                                type='number'
                                {...register('capacityMax', {valueAsNumber: true})}
                                fullWidth
                                size='small'
                                slotProps={{htmlInput: {min: 0}}}
                                error={!!errors.capacityMax}
                                helperText={errors.capacityMax?.message || 'Optional'}
                            />
                        </Grid>
                    </Grid>

                    {/* SECTION 4: Additional Settings */}
                    <Typography
                        variant='subtitle2'
                        sx={{fontWeight: 600, fontSize: '0.8rem', mb: 1.5, color: 'text.secondary'}}
                    >
                        Additional Settings
                    </Typography>
                    <Grid container spacing={1.5} sx={{mb: 1}}>
                        {/* Cover Image — full width upload zone */}
                        <Grid size={{xs: 12}}>
                            <Controller
                                name='coverImageUrl'
                                control={control}
                                render={({field}) => (
                                    <Box>
                                        <Box
                                            sx={{
                                                border: '2px dashed',
                                                borderColor: field.value ? 'primary.main' : 'divider',
                                                borderRadius: 2,
                                                p: 2.5,
                                                textAlign: 'center',
                                                cursor: 'pointer',
                                                bgcolor: field.value ? 'action.selected' : 'action.hover',
                                                transition: 'border-color 0.2s, background-color 0.2s',
                                                '&:hover': {borderColor: 'primary.main'},
                                                position: 'relative',
                                                minHeight: 100,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                            onClick={() => fileInputRef.current?.click()}
                                            onDragOver={(e) => e.preventDefault()}
                                            onDrop={(e) => handleFileDrop(e, field.onChange)}
                                        >
                                            {field.value ? (
                                                <Box sx={{position: 'relative', width: '100%'}}>
                                                    <Box
                                                        component='img'
                                                        src={field.value}
                                                        alt='Event background'
                                                        sx={{
                                                            maxHeight: 160,
                                                            maxWidth: '100%',
                                                            objectFit: 'contain',
                                                            borderRadius: 1,
                                                            display: 'block',
                                                            mx: 'auto',
                                                        }}
                                                    />
                                                    <Button
                                                        size='small'
                                                        variant='outlined'
                                                        color='error'
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            field.onChange('');
                                                        }}
                                                        sx={{mt: 1}}
                                                    >
                                                        Remove
                                                    </Button>
                                                </Box>
                                            ) : (
                                                <Box>
                                                    <CloudUploadIcon
                                                        sx={{fontSize: 36, color: 'text.secondary', mb: 1}}
                                                    />
                                                    <Typography variant='body2' color='text.secondary'>
                                                        Drop image here or click to browse
                                                    </Typography>
                                                    <Typography variant='caption' color='text.disabled'>
                                                        Supports JPG, PNG, GIF
                                                    </Typography>
                                                </Box>
                                            )}
                                            <input
                                                ref={fileInputRef}
                                                type='file'
                                                accept='image/*'
                                                style={{display: 'none'}}
                                                onChange={(e) => handleFileSelect(e, field.onChange)}
                                            />
                                        </Box>
                                    </Box>
                                )}
                            />
                        </Grid>

                        {/* Floor Plan — radio group with info text */}
                        <Grid size={{xs: 12}}>
                            <FormControl component='fieldset' fullWidth>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        flexWrap: 'wrap',
                                        mb: 1,
                                        gap: 0.5,
                                    }}
                                >
                                    <Typography
                                        variant='subtitle2'
                                        component='legend'
                                        sx={{fontWeight: 600, fontSize: '0.8rem', color: 'text.secondary'}}
                                    >
                                        Floor Plan
                                    </Typography>
                                    <Typography variant='caption' color='text.disabled' sx={{fontStyle: 'italic'}}>
                                        (Floor will be dedicated to the selected venue)
                                    </Typography>
                                </Box>
                                <Controller
                                    name='floorMapId'
                                    control={control}
                                    render={({field}) => (
                                        <RadioGroup {...field} row sx={{gap: 2}}>
                                            <FormControlLabel
                                                value=''
                                                control={<Radio size='small' />}
                                                label='None'
                                            />
                                            {floorMapsLoading && (
                                                <FormControlLabel
                                                    value='__loading__'
                                                    control={<Radio size='small' disabled />}
                                                    label='Loading…'
                                                    disabled
                                                />
                                            )}
                                            {!floorMapsLoading && floorMaps.map((fm) => (
                                                <FormControlLabel
                                                    key={fm.id}
                                                    value={fm.id}
                                                    control={<Radio size='small' />}
                                                    label={fm.name}
                                                />
                                            ))}
                                        </RadioGroup>
                                    )}
                                />
                                <FormHelperText>
                                    {floorMapsError
                                        ? 'Error loading floor maps'
                                        : !floorMapsLoading && floorMaps.length === 0
                                            ? 'No floor maps for this venue'
                                            : 'Optional — assign after creation if not set now'}
                                </FormHelperText>
                            </FormControl>
                        </Grid>
                    </Grid>
                </DialogContent>

                <DialogActions
                    sx={{
                        justifyContent: 'flex-end',
                        px: {xs: 1.5, sm: 2},
                        pb: {xs: 7, sm: 2},
                        pt: 1.5,
                        borderTop: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    <Box
                        sx={{
                            display: 'flex',
                            gap: 1,
                            width: {xs: '100%', sm: 'auto'},
                        }}
                    >
                        <Button
                            onClick={() => reset(DEFAULT_VALUES)}
                            variant='outlined'
                            color='warning'
                            disabled={isSubmitting}
                            size='small'
                            fullWidth
                        >
                            Reset
                        </Button>
                        <Button type='submit' variant='contained' disabled={isSubmitting} size='small' fullWidth>
                            {isSubmitting
                                ? 'Saving...'
                                : isEditMode
                                    ? 'Save'
                                    : 'Create'}
                        </Button>
                    </Box>
                </DialogActions>
            </form>

            {/* Unsaved Changes Confirmation Dialog */}
            <Dialog open={pendingClose} onClose={() => setPendingClose(false)} maxWidth='xs'>
                <DialogTitle sx={{fontSize: '1rem', fontWeight: 600}}>
                    Unsaved Changes
                </DialogTitle>
                <DialogContent>
                    <Typography variant='body2'>
                        You have unsaved changes. Are you sure you want to close?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPendingClose(false)} variant='outlined' size='small'>
                        No
                    </Button>
                    <Button onClick={handleConfirmClose} color='error' variant='contained' size='small'>
                        Yes
                    </Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    );
}

export default EventFormDialog;
