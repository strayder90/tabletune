import React, {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
    Grid,
    FormControl,
    LinearProgress,
    IconButton,
    MenuItem,
    useMediaQuery,
    useTheme, Divider,
} from '@mui/material';
import {Close as CloseIcon, CloudUpload as CloudUploadIcon} from '@mui/icons-material';
import dayjs from 'dayjs';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import {TimePicker} from '@mui/x-date-pickers/TimePicker';

import {dialogSlotProps} from '@constants';
import {zodResolver} from '@utils/zodResolver';
import type {Event} from '@/types/firestore';
import type {EventFormDialogProps} from '@modules/events/types';
import {
    eventFormSchema,
    type EventFormValues,
} from '@modules/events/validation/eventFormSchema';
import {eventToFormValues} from '@modules/events/utils/eventMapper';
import {useFloorMapsByVenue} from '@/hooks/floorMaps.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';

const DEFAULT_VALUES: EventFormValues = {
    name: '',
    description: '',
    startDate: '',
    startTime: '',
    capacityMin: null,
    capacityMax: null,
    status: 'draft',
    category: '',
    coverImageUrl: '',
    floorMapId: '',
};

function EventFormDialog({
    open,
    event,
    venueId,
    isSubmitting,
    onSubmit,
    onClose,
    isDeleting,
    submitError,
}: EventFormDialogProps): React.JSX.Element {
    const [eventSnapshot, setEventSnapshot] = useState<Event | null>(null);
    const isEditMode = Boolean(eventSnapshot || event);
    const shownEvent = eventSnapshot ?? event;
    const fileInputRef = useRef<HTMLInputElement>(null);
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    const {
        control,
        register,
        watch,
        handleSubmit: rhfHandleSubmit,
        reset,
        formState: {errors, isDirty},
    } = useForm<EventFormValues>({
        resolver: zodResolver(eventFormSchema),
        defaultValues: DEFAULT_VALUES,
    });

    // Reset form synchronously before paint to prevent create-form flash
    // when opening edit dialog
    useLayoutEffect(() => {
        if (open) {
            setEventSnapshot(event);

            if (event) {
                reset(eventToFormValues(event));
            } else {
                reset({
                    ...DEFAULT_VALUES,
                    startDate: dayjs().format('YYYY-MM-DD'),
                    startTime: '00:00',
                });
            }
        }
    }, [open, event, reset]);

    // Watch mandatory fields to disable Create button until filled
    const watchName = watch('name');
    const watchStartDate = watch('startDate');
    const watchStartTime = watch('startTime');
    const watchFloorMap = watch('floorMapId');
    const isCreateDisabled = !watchName || !watchStartDate || !watchStartTime || !watchFloorMap;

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

    const {id: activeVenueId, organizationId: activeOrgId} = useActiveVenue();
    const effectiveVenueId = shownEvent?.venueId || venueId || activeVenueId;
    const effectiveOrgId = shownEvent?.organizationId || activeOrgId;
    const {
        data: floorMaps = [],
        isLoading: floorMapsLoading,
        isError: floorMapsError,
    } = useFloorMapsByVenue(effectiveVenueId, effectiveOrgId);
    const activeFloorMaps = floorMaps.filter((fm) => fm.activeMap);

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}
        >
            {(isSubmitting || isDeleting || floorMapsLoading) && (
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
                        <Typography variant='body2' sx={{mt: '5px', color: 'text.disabled'}}>
                            {isEditMode
                                ? `Update details for ${shownEvent?.name}.`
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
                <DialogContent sx={{px: 1.5, py: 1}}>
                    {/* ── Submit Error ── */}
                    {submitError && (
                        <Typography
                            variant='body2'
                            color='error'
                            sx={{mb: 1.5, fontWeight: 600}}
                        >
                            {submitError}
                        </Typography>
                    )}

                    <Stack spacing={1.5}>
                        {/* Event Name */}
                        <TextField
                            label='Event Name'
                            {...register('name')}
                            fullWidth
                            required
                            size='small'
                            error={!!errors.name}
                            helperText={errors.name?.message}
                            disabled={isSubmitting || floorMapsLoading}
                            autoFocus
                        />

                        {/* Description */}
                        <TextField
                            label='Description'
                            {...register('description')}
                            fullWidth
                            disabled={isSubmitting || floorMapsLoading}
                            multiline
                            rows={2}
                            size='small'
                            error={!!errors.description}
                            helperText={errors.description?.message}
                        />

                        {/* Date + Time */}
                        <Grid container spacing={1.5} sx={{flexWrap: 'nowrap'}}>
                            <Grid size={{xs: 6}} sx={{minWidth: 0, overflow: 'visible'}}>
                                <Controller
                                    name='startDate'
                                    control={control}
                                    render={({field}) => (
                                        <DatePicker
                                            label='Event Date'
                                            value={field.value ? dayjs(field.value, 'YYYY-MM-DD') : null}
                                            onChange={(newValue) => {
                                                field.onChange(newValue ? newValue.format('YYYY-MM-DD') : '');
                                            }}
                                            format={isMobile ? 'DD/MM/YY' : 'DD/MMM/YYYY'}
                                            closeOnSelect
                                            slotProps={{
                                                textField: {
                                                    disabled: isSubmitting || floorMapsLoading,
                                                    size: 'small',
                                                    fullWidth: true,
                                                    required: true,
                                                    error: !!errors.startDate,
                                                    helperText: errors.startDate?.message,
                                                    sx: {
                                                        '& .MuiOutlinedInput-root': {
                                                            fontSize: {xs: '0.7rem', sm: '0.875rem'},
                                                            cursor: 'pointer',
                                                        },
                                                        '& .MuiOutlinedInput-input': {
                                                            textOverflow: 'clip',
                                                            WebkitTextFillColor: 'inherit',
                                                            paddingRight: {xs: '4px', sm: '8px'},
                                                        },
                                                        '& .MuiInputAdornment-root': {
                                                            marginLeft: {xs: '2px', sm: '8px'},
                                                        },
                                                    },
                                                },
                                                openPickerButton: {
                                                    size: 'small',
                                                    disabled: isSubmitting || floorMapsLoading,
                                                    sx: {
                                                        mr: {xs: -1, sm: -0.5},
                                                        cursor: 'pointer',
                                                        '& .MuiSvgIcon-root': {
                                                            fontSize: {xs: '1rem', sm: '1.25rem'},
                                                        },
                                                    },
                                                },
                                            }}
                                        />
                                    )}
                                />
                            </Grid>
                            <Grid size={{xs: 6}} sx={{minWidth: 0, overflow: 'visible'}}>
                                <Controller
                                    name='startTime'
                                    control={control}
                                    render={({field}) => (
                                        <TimePicker
                                            label='Event Time'
                                            value={field.value ? dayjs(field.value, 'HH:mm') : null}
                                            onChange={(newValue) => {
                                                field.onChange(newValue ? newValue.format('HH:mm') : '');
                                            }}
                                            ampm={false}
                                            closeOnSelect
                                            slotProps={{
                                                textField: {
                                                    disabled: isSubmitting || floorMapsLoading,
                                                    size: 'small',
                                                    fullWidth: true,
                                                    required: true,
                                                    error: !!errors.startTime,
                                                    helperText: errors.startTime?.message,
                                                    sx: {
                                                        '& .MuiOutlinedInput-root': {
                                                            fontSize: {xs: '0.75rem', sm: '0.875rem'},
                                                            cursor: 'pointer',
                                                        },
                                                        '& .MuiOutlinedInput-input': {
                                                            textOverflow: 'clip',
                                                            WebkitTextFillColor: 'inherit',
                                                            paddingRight: {xs: '4px', sm: '8px'},
                                                        },
                                                        '& .MuiInputAdornment-root': {
                                                            marginLeft: {xs: '2px', sm: '8px'},
                                                        },
                                                    },
                                                },
                                                openPickerButton: {
                                                    size: 'small',
                                                    disabled: isSubmitting || floorMapsLoading,
                                                    sx: {
                                                        mr: {xs: -1, sm: -0.5},
                                                        cursor: 'pointer',
                                                        '& .MuiSvgIcon-root': {
                                                            fontSize: {xs: '1rem', sm: '1.25rem'},
                                                        },
                                                    },
                                                },
                                            }}
                                        />
                                    )}
                                />
                            </Grid>
                        </Grid>

                        {/* Status + Category */}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <FormControl fullWidth size='small' error={!!errors.status}>
                                    <Controller
                                        name='status'
                                        control={control}
                                        render={({field}) => (
                                            <TextField
                                                select
                                                label='Event Status'
                                                size='small'
                                                {...field}
                                                fullWidth
                                                disabled={isSubmitting || floorMapsLoading}
                                                error={!!errors.status}
                                                helperText={errors.status?.message}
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
                                                <MenuItem value='draft'>Draft</MenuItem>
                                                <MenuItem value='confirmed'>Confirmed</MenuItem>
                                                <MenuItem value='completed'>Completed</MenuItem>
                                                <MenuItem value='cancelled'>Cancelled</MenuItem>
                                            </TextField>
                                        )}
                                    />
                                </FormControl>
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='Category'
                                    {...register('category')}
                                    fullWidth
                                    disabled={isSubmitting || floorMapsLoading}
                                    size='small'
                                    placeholder='e.g. Wedding, Special Event'
                                    error={!!errors.category}
                                    helperText={errors.category?.message}
                                />
                            </Grid>
                        </Grid>

                        {/* Capacity */}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='Min Capacity'
                                    type='number'
                                    {...register('capacityMin', {setValueAs: (v: string) => (v === '' ? null : Number(v))})}
                                    fullWidth
                                    disabled={isSubmitting || floorMapsLoading}
                                    size='small'
                                    slotProps={{htmlInput: {min: 0}}}
                                    error={!!errors.capacityMin}
                                    helperText={errors.capacityMin?.message}
                                />
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='Max Capacity'
                                    type='number'
                                    {...register('capacityMax', {setValueAs: (v: string) => (v === '' ? null : Number(v))})}
                                    fullWidth
                                    disabled={isSubmitting || floorMapsLoading}
                                    size='small'
                                    slotProps={{htmlInput: {min: 0}}}
                                    error={!!errors.capacityMax}
                                    helperText={errors.capacityMax?.message}
                                />
                            </Grid>
                        </Grid>

                        {/* Cover Image — compact upload zone */}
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
                                            p: 1.5,
                                            textAlign: 'center',
                                            cursor: 'pointer',
                                            bgcolor: field.value ? 'action.selected' : 'action.hover',
                                            transition: 'border-color 0.2s, background-color 0.2s',
                                            '&:hover': {borderColor: 'primary.main'},
                                            pointerEvents: floorMapsLoading ? 'none' : 'auto',
                                            position: 'relative',
                                            minHeight: 60,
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
                                                        maxHeight: 80,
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
                                                    sx={{mt: 0.5}}
                                                >
                                                    Remove
                                                </Button>
                                            </Box>
                                        ) : (
                                            <Box>
                                                <CloudUploadIcon
                                                    sx={{fontSize: 24, color: 'text.secondary', mb: 0.5}}
                                                />
                                                <Typography variant='caption' color='text.secondary' sx={{display: 'block'}}>
                                                    Cover image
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

                        {/* Floor Plan */}
                        <Controller
                            name='floorMapId'
                            control={control}
                            render={({field}) => {
                                const noActiveFloorMaps = !floorMapsLoading && !floorMapsError && activeFloorMaps.length === 0;

                                if (noActiveFloorMaps) {
                                    return (
                                        <TextField
                                            label='Select floor map *'
                                            size='small'
                                            fullWidth
                                            disabled={isSubmitting || true}
                                            value=''
                                            helperText='Create a floor map or activate the existing one to enable this field.'
                                        />
                                    );
                                }

                                return (
                                    <TextField
                                        select
                                        label='Select floor map *'
                                        size='small'
                                        {...field}
                                        fullWidth
                                        disabled={isSubmitting || floorMapsLoading || floorMapsError}
                                        error={floorMapsError}
                                        helperText={floorMapsError ? 'Error loading floor maps' : undefined}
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
                                        {!floorMapsLoading && activeFloorMaps.map((fm) => (
                                            <MenuItem key={fm.id} value={fm.id}>
                                                {fm.name}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                );
                            }}
                        />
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
                    <Box
                        sx={{
                            display: 'flex',
                            gap: 1,
                            width: {xs: '100%', sm: 'auto'},
                        }}
                    >
                        <Button
                            onClick={handleClose}
                            variant='outlined'
                            disabled={isSubmitting || floorMapsLoading}
                            size='small'
                            fullWidth
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => reset({
                                ...DEFAULT_VALUES,
                                startDate: dayjs().format('YYYY-MM-DD'),
                                startTime: '00:00',
                            })}
                            variant='outlined'
                            color='warning'
                            disabled={isSubmitting || floorMapsLoading}
                            size='small'
                            fullWidth
                        >
                            Reset
                        </Button>
                        <Button type='submit' variant='contained' disabled={isSubmitting || floorMapsLoading || (isEditMode ? !isDirty : isCreateDisabled)} size='small' fullWidth>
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
            <Dialog open={pendingClose} onClose={() => setPendingClose(false)} maxWidth='xs' slotProps={dialogSlotProps}>
                <DialogTitle sx={{fontSize: '1rem', fontWeight: 600}}>
                    <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                        Unsaved Changes
                        <IconButton
                            onClick={() => setPendingClose(false)}
                            size='small'
                            disabled={isSubmitting}
                            sx={{color: 'text.disabled'}}
                        >
                            <CloseIcon />
                        </IconButton>
                    </Box>
                </DialogTitle>
                <Divider />
                <DialogContent>
                    <Typography variant='body2' sx={{color: 'text.disabled'}}>
                        You have unsaved changes. Are you sure you want to close?
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setPendingClose(false)} variant='outlined' size='small'>
                        No
                    </Button>
                    <Button onClick={handleConfirmClose} color='error' variant='outlined' size='small'>
                        Yes
                    </Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    );
}

export default EventFormDialog;
