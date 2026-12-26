import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {Grid, MenuItem, Typography} from '@mui/material';
import ConfirmationNumberOutlined from '@mui/icons-material/ConfirmationNumberOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import MapOutlined from '@mui/icons-material/MapOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import SellOutlined from '@mui/icons-material/SellOutlined';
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
    eventFormSchemaFor,
    type EventFormValues,
} from '@modules/events/validation/eventFormSchema';
import {eventCategoryOptions, NO_CATEGORY_LABEL} from '@modules/events/utils/eventCategories';
import {eventFloorMapOptions} from '@modules/events/utils/eventFloorMapOptions';
import {eventToFormValues} from '@modules/events/utils/eventMapper';
import {useConfirmation} from '@/hooks/useConfirmation';
import {useFloorMapsByVenue} from '@/hooks/floorMaps.hooks';
import VenueTimeNotice from '@modules/app/components/VenueTimeNotice';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {describeEventHours, getEventNight, getEventStartDate, suggestEventEndTime, type VenueHours} from '@/utils/operations';

const DEFAULT_VALUES: EventFormValues = {
    name: '',
    entryPrice: '0',
    description: '',
    startDate: '',
    startTime: '',
    endTime: '',
    status: 'draft',
    category: '',
    coverImageUrl: '',
    floorMapId: '',
};

function initialValues(event: Event | null, venue: VenueHours, mainFloorMapId: string): EventFormValues {
    // The form works with evenings: a start after midnight belongs to the date before.
    if (event) return {...eventToFormValues(event, venue), startDate: event.startDate ? getEventNight(event, venue) : ''};

    const startDate = dayjs().format('YYYY-MM-DD');

    return {
        ...DEFAULT_VALUES,
        floorMapId: mainFloorMapId,
        startDate,
        endTime: suggestEventEndTime(startDate, venue),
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

    const {id: activeVenueId, organizationId: activeOrgId, dayToDayBusiness, timeZone, serviceHours} = useActiveVenue();
    const venueHours = useMemo<VenueHours>(() => ({dayToDayBusiness, timeZone, serviceHours}), [dayToDayBusiness, timeZone, serviceHours]);
    // An older event can lie outside the working hours. It only has to fit them once somebody changes its time.
    const [checksHours, setChecksHours] = useState(false);

    const {
        control,
        register,
        watch,
        handleSubmit: rhfHandleSubmit,
        reset,
        resetField,
        setValue,
        formState: {errors, isDirty, dirtyFields},
    } = useForm<EventFormValues>({
        resolver: zodResolver(checksHours ? eventFormSchemaFor(venueHours) : eventFormSchema),
        defaultValues: DEFAULT_VALUES,
    });

    const hasNewTimes = !isEditMode || Boolean(dirtyFields.startDate || dirtyFields.startTime || dirtyFields.endTime);

    if (checksHours !== hasNewTimes) setChecksHours(hasNewTimes);

    const effectiveVenueId = shownEvent?.venueId || venueId || activeVenueId;
    const effectiveOrgId = shownEvent?.organizationId || activeOrgId;
    const {
        data: floorMaps = [],
        isLoading: floorMapsLoading,
        isError: floorMapsError,
    } = useFloorMapsByVenue(effectiveVenueId, effectiveOrgId);
    const floorMapOptions = floorMapsLoading ? [] : eventFloorMapOptions(floorMaps, shownEvent);
    // The venue has one main floor for everything it does, so a new event starts with it.
    const mainFloorMapId = floorMaps.find(({activeMap}) => activeMap)?.id ?? '';

    // Reset form synchronously before paint to prevent create-form flash
    // when opening edit dialog
    const shownForm = useRef<{event: Event | null} | null>(null);
    useLayoutEffect(() => {
        if (!open) {
            shownForm.current = null;

            return;
        }

        // Working hours, floors and changes by a colleague that arrive after the form opened only correct what nobody typed yet.
        const keepDirtyValues = shownForm.current !== null && shownForm.current.event?.id === event?.id;

        shownForm.current = {event};
        setEventSnapshot(event);
        reset(initialValues(event, venueHours, mainFloorMapId), {keepDirtyValues});
    }, [open, event, reset, venueHours, mainFloorMapId]);

    // Create and Save stay disabled until every mandatory field is filled
    const watchName = watch('name');
    const watchStartDate = watch('startDate');
    const watchStartTime = watch('startTime');
    const watchFloorMap = watch('floorMapId');
    const isIncomplete = !watchName || !watchStartDate || !watchStartTime || !watch('endTime') || !watchFloorMap;

    // An event whose start nobody touched keeps it, also an older one that was saved at midnight of its own day.
    const calendarDateOf = ({startDate, startTime}: Pick<EventFormValues, 'startDate' | 'startTime'>) =>
        shownEvent?.startDate && !dirtyFields.startDate && !dirtyFields.startTime
            ? shownEvent.startDate.slice(0, 10) : getEventStartDate(startDate, startTime, venueHours);
    const calendarDate = watchStartDate && watchStartTime
        ? calendarDateOf({startDate: watchStartDate, startTime: watchStartTime}) : watchStartDate;

    // A new event lasts until the venue closes that day, until someone sets another end.
    const suggestEnd = (startDate: string) => {
        if (isEditMode || dirtyFields.endTime || !startDate) return;

        resetField('endTime', {defaultValue: suggestEventEndTime(startDate, venueHours)});
    };
    const openingHours = watchStartDate ? describeEventHours(watchStartDate, venueHours) : null;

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
    const pickerOptions = (name: 'startDate' | 'startTime' | 'endTime') => ({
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
                onSubmit={rhfHandleSubmit((values) => onSubmit({
                    ...values, startDate: calendarDateOf(values),
                }))}
                actions={(
                    <EntityFormActions
                        editing={isEditMode}
                        submitting={isSubmitting}
                        disabled={floorMapsLoading}
                        saveDisabled={disabled || isIncomplete || (isEditMode && !isDirty)}
                        onClose={handleClose}
                        onReset={() => reset(initialValues(shownEvent, venueHours, mainFloorMapId))}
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
                    <Grid size={{xs: 12, sm: 4}}>
                        <Controller
                            name='startDate'
                            control={control}
                            render={({field}) => (
                                <FormDatePicker label='Event Date' value={field.value} options={pickerOptions('startDate')}
                                    onChange={(value) => {
                                        field.onChange(value);
                                        suggestEnd(value);
                                    }} />
                            )}
                        />
                    </Grid>
                    <Grid size={{xs: 6, sm: 4}}>
                        <Controller
                            name='startTime'
                            control={control}
                            render={({field}) => (
                                <FormTimePicker label='Starts' Icon={ScheduleOutlined} value={field.value} onChange={field.onChange}
                                    options={pickerOptions('startTime')} />
                            )}
                        />
                    </Grid>
                    <Grid size={{xs: 6, sm: 4}}>
                        <Controller
                            name='endTime'
                            control={control}
                            render={({field}) => (
                                <FormTimePicker label='Ends' Icon={ScheduleOutlined} value={field.value} onChange={field.onChange}
                                    options={pickerOptions('endTime')} />
                            )}
                        />
                    </Grid>
                    {openingHours && (
                        <Grid size={12}>
                            <Typography variant='body2' sx={{color: 'text.secondary'}}>{openingHours}</Typography>
                        </Grid>
                    )}
                    {calendarDate !== watchStartDate && (
                        <Grid size={12}>
                            <Typography role='status' variant='body2' sx={{color: 'text.secondary'}}>
                                After midnight: starts {dayjs(calendarDate).format('ddd, MMM D')} at {watchStartTime}.
                            </Typography>
                        </Grid>
                    )}
                    <Grid size={12} sx={{'&:empty': {display: 'none'}}}><VenueTimeNotice /></Grid>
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
