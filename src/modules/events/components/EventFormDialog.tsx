import React, {useLayoutEffect, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {Grid, MenuItem} from '@mui/material';
import {
    ConfirmationNumberOutlined,
    EventOutlined,
    FlagOutlined,
    MapOutlined,
    NotesOutlined,
    ScheduleOutlined,
    SellOutlined,
} from '@mui/icons-material';
import dayjs from 'dayjs';

import ConfirmDialog from '@modules/app/components/ConfirmDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDatePicker from '@modules/app/components/FormDatePicker';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {zodResolver} from '@utils/zodResolver';
import type {Event} from '@/types/firestore';
import EventCoverField from '@modules/events/components/EventCoverField';
import type {EventFormDialogProps} from '@modules/events/types';
import {
    eventFormSchema,
    type EventFormValues,
} from '@modules/events/validation/eventFormSchema';
import {eventCategoryOptions, NO_CATEGORY_LABEL} from '@modules/events/utils/eventCategories';
import {eventFloorMapOptions} from '@modules/events/utils/eventFloorMapOptions';
import {eventToFormValues} from '@modules/events/utils/eventMapper';
import {useConfirmation} from '@/hooks/useConfirmation';
import {useFloorMapsByVenue} from '@/hooks/floorMaps.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';

const DEFAULT_VALUES: EventFormValues = {
    name: '',
    entryPrice: '0',
    description: '',
    startDate: '',
    startTime: '',
    status: 'draft',
    category: '',
    coverImageUrl: '',
    floorMapId: '',
};

function initialValues(event: Event | null): EventFormValues {
    return event ? eventToFormValues(event) : {
        ...DEFAULT_VALUES,
        startDate: dayjs().format('YYYY-MM-DD'),
        startTime: '00:00',
    };
}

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

    const {
        control,
        register,
        watch,
        handleSubmit: rhfHandleSubmit,
        reset,
        setValue,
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
            reset(initialValues(event));
        }
    }, [open, event, reset]);

    // Create and Save stay disabled until every mandatory field is filled
    const watchName = watch('name');
    const watchStartDate = watch('startDate');
    const watchStartTime = watch('startTime');
    const watchFloorMap = watch('floorMapId');
    const isIncomplete = !watchName || !watchStartDate || !watchStartTime || !watchFloorMap;

    const restoreEmptyPrice = (event: React.FocusEvent<HTMLInputElement>) => {
        if (event.target.value === '') {
            setValue('entryPrice', DEFAULT_VALUES.entryPrice, {shouldDirty: true});
        }
    };

    const closeConfirmation = useConfirmation(open);

    const handleClose = () => {
        if (isDirty) {
            closeConfirmation.ask();
        } else if (!isSubmitting) {
            onClose();
        }
    };

    const {id: activeVenueId, organizationId: activeOrgId} = useActiveVenue();
    const effectiveVenueId = shownEvent?.venueId || venueId || activeVenueId;
    const effectiveOrgId = shownEvent?.organizationId || activeOrgId;
    const {
        data: floorMaps = [],
        isLoading: floorMapsLoading,
        isError: floorMapsError,
    } = useFloorMapsByVenue(effectiveVenueId, effectiveOrgId);
    const floorMapOptions = floorMapsLoading ? [] : eventFloorMapOptions(floorMaps, shownEvent);
    const floorMapHint = floorMapOptions.length === 0 && !floorMapsLoading
        ? 'Create a floor map or activate the existing one to enable this field.'
        : undefined;
    const floorMapField = {
        label: 'Select floor map',
        Icon: MapOutlined,
        required: true,
        error: floorMapsError,
        helperText: floorMapsError ? 'Error loading floor maps' : floorMapHint,
    };

    // An event cannot be saved without a floor map, so the whole form waits for the list.
    const disabled = isSubmitting || floorMapsLoading;
    const fieldState = (name: keyof EventFormValues) => ({
        disabled,
        error: Boolean(errors[name]),
        helperText: errors[name]?.message,
    });
    const pickerOptions = (name: 'startDate' | 'startTime') => ({
        ...fieldState(name),
        clipText: true,
        disablePickerButton: disabled,
    });

    return (
        <>
            <FormDialog
                open={open}
                title={isEditMode ? 'Edit Event' : 'Create New Event'}
                description={isEditMode ? `Update details for ${shownEvent?.name}.` : 'Set up a new event with all the details.'}
                avatar={<GradientAvatar><EventOutlined /></GradientAvatar>}
                busy={isSubmitting || isDeleting || floorMapsLoading}
                error={submitError}
                onClose={handleClose}
                onSubmit={rhfHandleSubmit((values) => onSubmit(values))}
                actions={(
                    <EntityFormActions
                        editing={isEditMode}
                        submitting={isSubmitting}
                        disabled={floorMapsLoading}
                        saveDisabled={disabled || isIncomplete || (isEditMode && !isDirty)}
                        onClose={handleClose}
                        onReset={() => reset(initialValues(shownEvent))}
                    />
                )}
            >
                <Grid container spacing={1.5}>
                    <Grid size={{xs: 7, sm: 8}}>
                        <FormField label='Event Name' Icon={EventOutlined} required autoFocus {...register('name')} {...fieldState('name')} />
                    </Grid>
                    <Grid size={{xs: 5, sm: 4}}>
                        <FormField
                            label='Entry Price'
                            Icon={ConfirmationNumberOutlined}
                            type='number'
                            slotProps={{htmlInput: {min: 0, step: 'any', inputMode: 'decimal'}}}
                            // Typing replaces the default 0 instead of adding to it.
                            onFocus={({target}) => (target as HTMLInputElement).select()}
                            {...register('entryPrice', {onBlur: restoreEmptyPrice})}
                            {...fieldState('entryPrice')}
                        />
                    </Grid>
                </Grid>

                <FormField label='Description' Icon={NotesOutlined} multiline rows={2} {...register('description')} {...fieldState('description')} />

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        <Controller
                            name='startDate'
                            control={control}
                            render={({field}) => (
                                <FormDatePicker label='Event Date' value={field.value} onChange={field.onChange} options={pickerOptions('startDate')} />
                            )}
                        />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <Controller
                            name='startTime'
                            control={control}
                            render={({field}) => (
                                <FormTimePicker label='Event Time' Icon={ScheduleOutlined} value={field.value} onChange={field.onChange}
                                    options={pickerOptions('startTime')} />
                            )}
                        />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <Controller
                            name='status'
                            control={control}
                            render={({field}) => (
                                <FormField select label='Event Status' Icon={FlagOutlined} {...field} {...fieldState('status')}>
                                    <MenuItem value='draft'>Draft</MenuItem>
                                    <MenuItem value='confirmed'>Confirmed</MenuItem>
                                    <MenuItem value='completed'>Completed</MenuItem>
                                    <MenuItem value='cancelled'>Cancelled</MenuItem>
                                </FormField>
                            )}
                        />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <Controller
                            name='category'
                            control={control}
                            render={({field}) => (
                                <FormField select label='Category' Icon={SellOutlined} {...field} {...fieldState('category')} slotProps={{select: {displayEmpty: true}}}>
                                    <MenuItem value=''>{NO_CATEGORY_LABEL}</MenuItem>
                                    {eventCategoryOptions(shownEvent?.category).map((category) => (
                                        <MenuItem key={category} value={category}>{category}</MenuItem>
                                    ))}
                                </FormField>
                            )}
                        />
                    </Grid>
                </Grid>

                <Controller
                    name='floorMapId'
                    control={control}
                    render={({field}) => floorMapOptions.length === 0 ? (
                        <FormField {...floorMapField} disabled value='' />
                    ) : (
                        <FormField select {...floorMapField} {...field} disabled={disabled || floorMapsError}>
                            {floorMapOptions.map(({id, name}) => (
                                <MenuItem key={id} value={id}>{name}</MenuItem>
                            ))}
                        </FormField>
                    )}
                />

                <Controller
                    name='coverImageUrl'
                    control={control}
                    render={({field}) => <EventCoverField value={field.value} disabled={floorMapsLoading} onChange={field.onChange} />}
                />
            </FormDialog>

            <ConfirmDialog
                open={closeConfirmation.isOpen}
                title='Unsaved Changes'
                confirmLabel='Yes'
                cancelLabel='No'
                onClose={closeConfirmation.close}
                onConfirm={() => {
                    closeConfirmation.close();
                    onClose();
                }}
            >
                You have unsaved changes. Are you sure you want to close?
            </ConfirmDialog>
        </>
    );
}

export default EventFormDialog;
