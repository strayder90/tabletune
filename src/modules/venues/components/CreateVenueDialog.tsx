import {useLayoutEffect, useMemo} from 'react';
import {Autocomplete, Grid, MenuItem} from '@mui/material';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';

import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FloorCountField from '@modules/app/components/FloorCountField';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormSection from '@modules/app/components/FormSection';
import FormSwitch from '@modules/app/components/FormSwitch';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import {createVenueSchema} from '@modules/venues/forms/createVenueSchema';
import {useCreateVenueForm} from '@modules/venues/hooks/useCreateVenueForm';
import VenueServiceHoursFields from '@modules/venues/components/VenueServiceHoursFields';
import {defaultServiceHours, resolveVenueTimeZone} from '@/utils/venue-time';
import {filterVenueTimeZones, getDefaultVenueTimeZone, getVenueTimeZoneOptions} from '@/utils/venue-timezones';
import type {Venue} from '@/types/firestore';
import {useConfirmation} from '@/hooks/useConfirmation';
import type {ShownError} from '@utils/errors/types';

export interface CreateVenueDialogProps {
    open: boolean;
    onClose: () => void;
    onSubmit: (_values: CreateVenueFormValues) => void;
    isSubmitting: boolean;
    submitError: ShownError | null;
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
    isDeleting = false,
}: CreateVenueDialogProps): React.JSX.Element {
    const isEditMode = Boolean(venue);
    const deleteConfirmation = useConfirmation(open);
    const {
        register,
        handleSubmit,
        formState: {errors, isDirty},
        reset,
        setValue,
        watch,
    } = useCreateVenueForm();
    const timeZone = watch('timeZone');
    const dayToDayBusiness = watch('dayToDayBusiness') ?? false;
    const timeZoneOptions = useMemo(() => getVenueTimeZoneOptions(timeZone), [timeZone]);

    // Reset and pre-fill when opening — useLayoutEffect avoids flash of stale data
    useLayoutEffect(() => {
        if (open) {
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

    const textField = (name: 'name' | 'address') => ({
        ...register(name),
        disabled: isSubmitting,
        error: Boolean(errors[name]),
        helperText: errors[name]?.message,
    });

    const values = watch();
    // A wrong name is explained when the form is submitted. The time zone and the hours say at once what is wrong with them.
    const canSubmit = Boolean(values.name.trim() && values.address.trim())
        && !createVenueSchema.safeParse(values).error?.issues.some(({path}) => path[0] !== 'name');
    const missingDefaults = Boolean(venue && (resolveVenueTimeZone(venue.timeZone).isFallback || !venue.serviceHours));
    const saveDisabled = isSubmitting || !canSubmit || (isEditMode && !isDirty && !missingDefaults);

    return (
        <>
            <FormDialog
                open={open}
                title={isEditMode ? 'Edit Venue' : 'Create New Venue'}
                description={isEditMode ? `Update details for ${venue?.name}.` : 'Set up a new venue with all the details.'}
                avatar={<GradientAvatar><StorefrontOutlined /></GradientAvatar>}
                busy={isSubmitting || isDeleting}
                closeDisabled={isSubmitting}
                error={submitError}
                onClose={handleClose}
                onSubmit={handleSubmit((values) => onSubmit(values))}
                actions={(
                    <EntityFormActions
                        editing={isEditMode}
                        submitting={isSubmitting}
                        deleting={isDeleting}
                        saveDisabled={saveDisabled}
                        onClose={handleClose}
                        onDelete={onDelete ? deleteConfirmation.ask : undefined}
                    />
                )}
            >
                <FormField label='Venue Name' Icon={StorefrontOutlined} placeholder='e.g. The Ritz Club' required autoFocus {...textField('name')} />

                <FormField label='Address' Icon={PlaceOutlined} placeholder='123 Main Street, City' required {...textField('address')} />

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 12, sm: 6}}>
                        <FormField
                            select
                            name='type'
                            label='Venue Type'
                            Icon={CategoryOutlined}
                            required
                            value={watch('type')}
                            onChange={(event) => setValue('type', event.target.value as CreateVenueFormValues['type'], {shouldDirty: true})}
                            disabled={isSubmitting}
                            error={Boolean(errors.type)}
                            helperText={errors.type?.message}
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
                        </FormField>
                    </Grid>
                    <Grid size={{xs: 12, sm: 6}}>
                        <Autocomplete
                            options={timeZoneOptions}
                            filterOptions={(zones, {inputValue}) => filterVenueTimeZones(zones, inputValue)}
                            value={timeZone || ''}
                            disableClearable
                            disabled={isSubmitting}
                            onChange={(_, zone) => setValue('timeZone', zone, {shouldDirty: true, shouldValidate: true})}
                            renderInput={(params) => (
                                <FormField
                                    {...params}
                                    label='Venue timezone'
                                    Icon={PublicOutlined}
                                    placeholder='Search city or timezone'
                                    error={Boolean(errors.timeZone)}
                                    helperText={errors.timeZone?.message ?? 'Timezone for working days'}
                                />
                            )}
                        />
                    </Grid>
                </Grid>

                <FloorCountField
                    label='Floors'
                    description='Default for new floor maps.'
                    value={watch('defaultFloorCount') ?? 1}
                    disabled={isSubmitting}
                    onChange={(count) => setValue('defaultFloorCount', count, {shouldDirty: true})}
                />
                <FormSwitch
                    title='Active'
                    description='Show this venue as active.'
                    Icon={BoltOutlined}
                    ariaLabel='Venue active'
                    checked={watch('active')}
                    disabled={isSubmitting}
                    onChange={(checked) => setValue('active', checked, {shouldDirty: true})}
                />
                <FormSwitch
                    title='Day to day operations'
                    description='Recommended for restaurants, lounges and bars.'
                    Icon={CalendarMonthOutlined}
                    checked={dayToDayBusiness}
                    disabled={isSubmitting}
                    onChange={(checked) => setValue('dayToDayBusiness', checked, {shouldDirty: true})}
                />
                {dayToDayBusiness && (
                    <FormSection
                        title='Configure working hours'
                        description='Opening times for each day.'
                        Icon={ScheduleOutlined}
                        collapsible
                    >
                        <VenueServiceHoursFields
                            value={watch('serviceHours') ?? defaultServiceHours()}
                            disabled={isSubmitting}
                            onChange={(hours) => setValue('serviceHours', hours, {shouldDirty: true, shouldValidate: true})}
                        />
                    </FormSection>
                )}
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleteConfirmation.isOpen}
                title='Delete Venue?'
                deleting={isDeleting}
                onClose={deleteConfirmation.close}
                onConfirm={() => {
                    onDelete?.();
                    deleteConfirmation.close();
                }}
            >
                Are you sure you want to delete <strong>{venue?.name}</strong>? All its events, floors, tables and reservations
                will be deleted too. Guests and team members stay. This can&apos;t be undone.
            </ConfirmDeleteDialog>
        </>
    );
}

export default CreateVenueDialog;
