import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {Grid, MenuItem} from '@mui/material';
import {
    BadgeOutlined, EventOutlined, EventSeatOutlined, FlagOutlined, GroupsOutlined, NotesOutlined, ScheduleOutlined,
} from '@mui/icons-material';
import dayjs from 'dayjs';

import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDatePicker from '@modules/app/components/FormDatePicker';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {zodResolver} from '@utils/zodResolver';
import {useFindOrCreateGuest, useGuest, useUpdateGuest} from '@/hooks/guests.hooks';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useVenue} from '@/hooks/venues.hooks';
import {useCreateReservationWithTableAssignment, useUpdateReservation, useDeleteReservation, useMoveReservationToWaitingList} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import {useAppSelector} from '@/redux/hooks';
import {selectUser} from '@/redux/authentication/authenticationSelectors';
import type {CreateReservationInput, Event, ReservationStatus, ReservationTag, UpdateGuestProfileInput, UpdateReservationInput, ExtraReservationUpdates} from '@/types/firestore';
import type {ReservationFormDialogProps} from '@modules/floorEditor/types';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {formatEventOptionLabel, selectDefaultEventId} from '@modules/floorEditor/utils/eventSelection';
import {
    createReservationFormSchema, LIFECYCLE_STATUS, RESERVATION_FORM_DEFAULTS, toReservationFormValues,
} from '@modules/floorEditor/utils/reservationForm';
import type {ReservationFormValues as FormValues} from '@modules/floorEditor/utils/reservationForm';
import GuestContactFields from '@modules/reservations/components/GuestContactFields';
import ReservationDialogDetail from '@modules/reservations/components/ReservationDialogDetail';
import ReservationTagField from '@modules/reservations/components/ReservationTagField';

function createUserId(user: {uid: string} | null): string {
    return user?.uid ?? '';
}

const EMPTY_EVENTS: Event[] = [];

function ReservationFormDialog({
    open,
    onClose,
    tableLabel = '',
    tableId,
    eventId,
    venueId,
    organizationId,
    existingReservation,
    readOnly = false,
    enableEventSelection = false,
    initialDate,
    initialTime,
    permissionResource = 'reservations',
    onSaved,
}: ReservationFormDialogProps): React.JSX.Element {
    const isRO = !!readOnly;
    // Cache last valid existingReservation so form doesn't flash "add" during close animation.
    // useLayoutEffect (not useEffect) so the cache is re-pinned BEFORE the prevOpenRef
    // create-defaults reset effect runs — a create open must see effectiveReservation ===
    // undefined in the same commit, or the today's-date reset never fires.
    const cachedReservationRef = useRef(existingReservation);
    useLayoutEffect(() => {
        if (open) {
            cachedReservationRef.current = existingReservation;
        }
    }, [open, existingReservation]);
    const effectiveReservation = existingReservation || cachedReservationRef.current;
    const effectiveIsEditMode = !!effectiveReservation;

    // Cache last valid tableId so the dialog header/layout doesn't flash wait-list
    // mode during the close animation when the parent clears tableId.
    // Mirror the existing reservation cache: pin when open, preserve when closed.
    // Uses `open ? tableId : cached` (not `??`) so a reopen-create with tableId=undefined
    // correctly shows wait-list mode on the first frame instead of inheriting a stale cache.
    const cachedTableIdRef = useRef(tableId);
    useLayoutEffect(() => {
        if (open) {
            cachedTableIdRef.current = tableId;
        }
    }, [open, tableId]);
    // Display-time table context — pinned to the open snapshot so the header/layout
    // stays in the mode the dialog was opened with through the close fade-out.
    const effectiveTableId = open ? tableId : cachedTableIdRef.current;
    const effectiveIsWaitListMode = !effectiveTableId;

    // ONE gate for hook args, validation, default effect, render, and submit.
    const isEventSelectionEnabled = enableEventSelection && effectiveIsWaitListMode;
    const eventsEnabled = isEventSelectionEnabled && !!venueId && !!organizationId;
    const eventsQuery = useEventsByVenue(
        eventsEnabled ? venueId : undefined,
        eventsEnabled ? organizationId : undefined
    );
    const events = eventsQuery.data ?? EMPTY_EVENTS;
    const defaultEventId = useMemo(
        () => eventId && events.some((event) => event.id === eventId)
            ? eventId
            : selectDefaultEventId(events),
        [events, eventId]
    );
    // First matching branch wins. `isLoading`, never bare `isPending`: a disabled
    // v5 query stays pending and would otherwise be mislabelled as loading.
    const eventStateMessage = eventsQuery.isError
        ? 'Could not load events. Try again.'
        : !eventsEnabled
            ? 'Event selection unavailable.'
            : eventsQuery.isLoading || eventsQuery.isFetching
                ? 'Loading events…'
                : eventsQuery.isSuccess && events.length === 0
                    ? 'No events available.'
                    : '';
    const isEventQueryReady = eventStateMessage === '';

    const user = useAppSelector(selectUser);
    const userId = createUserId(user);
    const isEditMode = effectiveIsEditMode;
    // Wait-list mode: no tableId — card edits always use wait-list layout
    const isWaitListMode = !tableId;

    const findOrCreateGuest = useFindOrCreateGuest();
    const createReservationWithTableAssignment = useCreateReservationWithTableAssignment();
    const updateReservation = useUpdateReservation();
    const deleteReservation = useDeleteReservation();
    const moveReservationToWaitingList = useMoveReservationToWaitingList();

    const {data: guestProfile} = useGuest(effectiveReservation?.guestId);
    const updateGuest = useUpdateGuest();

    const {data: users} = useUsersByOrganization(organizationId);
    const {data: venue} = useVenue(venueId);
    const {data: owner} = useUser(venue?.ownerId);
    const venueUsers = useMemo(() => {
        const members = new Map((users ?? [])
            .filter((u) => u.isActive && (u.venueIds.includes(venueId) || u.id === venue?.ownerId))
            .map((u) => [u.id, u]));

        if (owner?.isActive && owner.id === venue?.ownerId) members.set(owner.id, owner);

        return [...members.values()];
    }, [users, venueId, venue?.ownerId, owner]);

    const isSubmitting = createReservationWithTableAssignment.isPending || updateReservation.isPending || moveReservationToWaitingList.isPending || deleteReservation.isPending || updateGuest.isPending;

    // The dialog is opened from table clicks (a READ affordance), never from a
    // permission-gated route, so it re-checks the page's DELETE bit
    // itself instead of trusting the caller: the Delete button is hidden when
    // the bit is absent, AND `handleConfirmDelete` re-asserts it before firing
    // the mutation (an already-open confirm dialog can outlive a permission
    // flip). Fail-closed: an unresolved role grants nothing.
    const {can} = usePermissionGate();
    const canDelete = can(permissionResource, PermissionAction.DELETE);

    const editFormValues = useMemo(
        () => effectiveReservation && toReservationFormValues(effectiveReservation, guestProfile),
        [effectiveReservation, guestProfile]
    );

    const resolver = useMemo(
        () => zodResolver(createReservationFormSchema(isEventSelectionEnabled)),
        [isEventSelectionEnabled]
    );

    const {
        register,
        handleSubmit,
        control,
        reset,
        getFieldState,
        getValues,
        setValue,
        formState: {errors, isDirty, isValid},
    } = useForm<FormValues>({
        resolver,
        mode: 'onChange',
        defaultValues: RESERVATION_FORM_DEFAULTS,
        values: editFormValues,
    });

    // Resets create-mode defaults on each open: today's date + 00:00.
    // Always-mounted dialog — re-applies on every open so date doesn't go stale.
    // Guard reads cachedReservationRef at EFFECT time (not effectiveReservation):
    // effectiveReservation is a render-time closure that stays stale until the cache
    // ref is cleared by the layout effect above — reading the ref lets a create open
    // (open=true, reservation cleared) reset to today even on the very first frame.
    const prevOpenRef = useRef(false);
    useLayoutEffect(() => {
        if (open && !prevOpenRef.current && !cachedReservationRef.current) {
            reset({
                ...RESERVATION_FORM_DEFAULTS,
                reservedBy: venueUsers.some((u) => u.id === userId) ? userId : '',
                date: initialDate ?? dayjs().format('YYYY-MM-DD'),
                time: initialTime ?? '00:00',
            });
        }
        prevOpenRef.current = open;
    }, [open, effectiveReservation, reset, userId, venueUsers, initialDate, initialTime]);

    // The profile and venue can arrive after the dialog opens. Preserve any
    // choice already made while those queries were loading.
    useEffect(() => {
        if (!open || isEditMode || !userId || !venueUsers.some((u) => u.id === userId)) return;

        if (getFieldState('reservedBy').isTouched || getValues('reservedBy')) return;

        setValue('reservedBy', userId, {shouldValidate: true, shouldDirty: false});
    }, [open, isEditMode, userId, venueUsers, getFieldState, getValues, setValue]);

    // Auto-default only while the field is untouched and empty.
    useEffect(() => {
        if (!open || !isEventSelectionEnabled || !eventsQuery.isSuccess) return;

        if (getFieldState('eventId').isTouched || getValues('eventId')) return;

        if (defaultEventId) {
            setValue('eventId', defaultEventId, {shouldValidate: true, shouldDirty: false});
        }
    }, [
        open,
        isEventSelectionEnabled,
        eventsQuery.isSuccess,
        events,
        defaultEventId,
        getFieldState,
        getValues,
        setValue,
    ]);

    const [submitError, setSubmitError] = useState<string | null>(null);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

    const onSubmit = useCallback(async (values: FormValues) => {
        if (!open) return;

        // Read-only mode hides the submit button; this is the belt to that
        // suspenders — Enter-key submit must be a no-op too, otherwise a
        // disabled form could still push a write the rules refuse.
        if (isRO) return;

        // Blocks Enter-key double-submit while a mutation is already pending
        if (isSubmitting) return;

        setSubmitError(null);

        const phoneNumber = values.phoneNumber.trim() || null;
        const email = values.email.trim();

        try {
            if (isEditMode && existingReservation) {
                // Update guest profile if names or phone number changed
                if (guestProfile) {
                    const guestUpdates: UpdateGuestProfileInput = {};

                    if (values.firstName.trim() !== guestProfile.firstName) {
                        guestUpdates.firstName = values.firstName.trim();
                    }

                    if (values.lastName.trim() !== guestProfile.lastName) {
                        guestUpdates.lastName = values.lastName.trim();
                    }

                    if (phoneNumber !== (guestProfile.phoneNumber ?? null)) {
                        guestUpdates.phoneNumber = phoneNumber;
                    }

                    if (email !== (guestProfile.email ?? '')) {
                        guestUpdates.email = email;
                    }

                    if (Object.keys(guestUpdates).length > 0) {
                        await updateGuest.mutateAsync({
                            guestId: existingReservation.guestId,
                            data: guestUpdates,
                        });
                    }
                }

                const isTerminalOrigin =
                    existingReservation.status === 'completed' ||
                    existingReservation.status === 'cancelled' ||
                    existingReservation.status === 'no_show';

                // Detach to waiting list ONLY for live reservations (pending/
                // confirmed/arrived/checked_in) + legacy waiting bug-state (waiting
                // still holding a tableId). Terminal origins stay terminal — a
                // completed/cancelled/no_show guest edited to Free is preserved in
                // History via LIFECYCLE_STATUS (free → completed), NOT resurrected.
                if (!isWaitListMode && values.status === 'free' && !isTerminalOrigin) {
                    const extraUpdates: ExtraReservationUpdates = {
                        guestsCount: values.guestsCount,
                        notes: values.notes || '',
                        date: values.date,
                        time: values.time,
                    };

                    if (values.tag) {
                        extraUpdates.tag = values.tag as ReservationTag;
                    }

                    if (values.reservedBy) {
                        extraUpdates.reservedBy = values.reservedBy;
                    }

                    // ONE reservation write: detach (status: 'waiting', tableId: null)
                    // + same-submit non-lifecycle field edits in a single updateDoc
                    await moveReservationToWaitingList.mutateAsync({
                        reservationId: existingReservation.id,
                        extraUpdates,
                    });
                } else {
                    const updateData: Record<string, unknown> = {
                        guestsCount: values.guestsCount,
                        notes: values.notes || '',
                        date: values.date,
                        time: values.time,
                    };

                    if (values.tag) {
                        updateData.tag = values.tag as ReservationTag;
                    }

                    if (values.reservedBy) {
                        updateData.reservedBy = values.reservedBy;
                    }

                    // Don't map status in wait-list mode — no status field in form
                    if (!isWaitListMode) {
                        const lifecycleStatus = LIFECYCLE_STATUS[values.status];

                        if (lifecycleStatus) {
                            updateData.status = lifecycleStatus;
                        }
                    }

                    await updateReservation.mutateAsync({
                        reservationId: existingReservation.id,
                        data: updateData as unknown as UpdateReservationInput,
                    });
                }
            } else {
                if (!isWaitListMode && values.status === 'free') {
                    setSubmitError('New reservations require a reserved or occupied table.');

                    return;
                }

                const guestId = await findOrCreateGuest.mutateAsync({
                    organizationId,
                    firstName: values.firstName.trim(),
                    lastName: values.lastName.trim(),
                    phoneNumber,
                    email,
                });

                const createData: CreateReservationInput = {
                    organizationId,
                    venueId,
                    eventId: isWaitListMode && isEventSelectionEnabled ? values.eventId : eventId,
                    guestId,
                    ...(!isWaitListMode ? {tableId} : {}),
                    status: isWaitListMode ? 'waiting' as ReservationStatus : LIFECYCLE_STATUS[values.status] ?? 'confirmed',
                    guestsCount: values.guestsCount,
                    notes: values.notes || '',
                    date: values.date,
                    time: values.time,
                    createdBy: userId,
                };

                if (values.tag) {
                    createData.tag = values.tag as ReservationTag;
                }

                if (values.reservedBy) {
                    createData.reservedBy = values.reservedBy;
                }

                await createReservationWithTableAssignment.mutateAsync(createData);
            }

            onSaved?.();
            onClose();
        } catch (err) {
            setSubmitError(err instanceof Error ? err.message : 'An unexpected error occurred');
        }
    }, [
        isEditMode,
        isWaitListMode,
        isEventSelectionEnabled,
        existingReservation,
        guestProfile,
        updateGuest,
        updateReservation,
        moveReservationToWaitingList,
        findOrCreateGuest,
        organizationId,
        createReservationWithTableAssignment,
        venueId,
        eventId,
        tableId,
        userId,
        isSubmitting,
        isRO,
        open,
        onClose,
        onSaved,
    ]);

    const disabled = isSubmitting || isRO;
    const fieldState = (name: keyof FormValues) => ({
        disabled,
        error: Boolean(errors[name]),
        helperText: errors[name]?.message,
    });

    const guestsCountField = (
        <FormField
            label='Guests'
            Icon={GroupsOutlined}
            type='number'
            required
            slotProps={{htmlInput: {min: 1}}}
            {...register('guestsCount', {setValueAs: (v) => (v === '' ? '' : Number(v))})}
            {...fieldState('guestsCount')}
        />
    );

    const tagField = (
        <Controller
            name='tag'
            control={control}
            render={({field}) => <ReservationTagField {...field} {...fieldState('tag')} />}
        />
    );

    const reservedByField = (
        <Controller
            name='reservedBy'
            control={control}
            render={({field}) => (
                <FormField
                    select
                    label='Reserved by'
                    Icon={BadgeOutlined}
                    required
                    {...field}
                    {...fieldState('reservedBy')}
                    disabled={disabled || venueUsers.length === 0}
                    helperText={errors.reservedBy?.message || (venueUsers.length === 0 ? 'Add team members to enable this field.' : '')}
                >
                    {venueUsers.map((u) => <MenuItem key={u.id} value={u.id}>{u.firstName} {u.lastName}</MenuItem>)}
                </FormField>
            )}
        />
    );

    const handleConfirmDelete = useCallback(async () => {
        if (!existingReservation) return;

        // Defense in depth: the Delete button is hidden (not disabled) when the
        // bit or read-only mode withholds it, but `deleteConfirmOpen` survives a
        // permission flip between opening the confirm dialog and confirming it
        // (role revoked, `readOnly` toggled, a different read-only caller). The
        // Firestore rules remain the boundary — this only stops the app from
        // firing a write it already knows is unauthorized.
        if (!canDelete || isRO) {
            setDeleteConfirmOpen(false);

            return;
        }

        setSubmitError(null);

        try {
            await deleteReservation.mutateAsync(existingReservation.id);
            setDeleteConfirmOpen(false);
            onClose();
        } catch (err) {
            setDeleteConfirmOpen(false);
            setSubmitError(err instanceof Error ? err.message : 'Failed to delete reservation');
        }
    }, [existingReservation, deleteReservation, onClose, canDelete, isRO]);

    const handleClose = () => {
        if (!isSubmitting) onClose();
    };

    return (
        <>
            <FormDialog
                open={open}
                title={isEditMode ? 'Edit Reservation' : (effectiveIsWaitListMode ? 'Add to Wait List' : 'New Reservation')}
                description={<ReservationDialogDetail waitList={effectiveIsWaitListMode} tableLabel={tableLabel} />}
                avatar={<GradientAvatar><EventSeatOutlined /></GradientAvatar>}
                busy={isSubmitting}
                closeDisabled={isSubmitting}
                error={submitError}
                onErrorClose={() => setSubmitError(null)}
                onClose={handleClose}
                onSubmit={handleSubmit(onSubmit)}
                actions={(
                    <EntityFormActions
                        editing={isEditMode}
                        submitting={isSubmitting}
                        saveDisabled={isSubmitting || (isEditMode ? !isDirty : !isValid)}
                        readOnly={isRO}
                        onClose={handleClose}
                        // Hidden, not disabled: nobody is offered a delete they may not perform.
                        onDelete={canDelete ? () => setDeleteConfirmOpen(true) : undefined}
                    />
                )}
            >
                <GuestContactFields
                    firstName={{...register('firstName'), ...fieldState('firstName'), autoFocus: !isEditMode}}
                    lastName={{...register('lastName'), ...fieldState('lastName')}}
                    phoneNumber={{...register('phoneNumber'), ...fieldState('phoneNumber')}}
                    email={{...register('email'), ...fieldState('email')}}
                />

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        <Controller
                            name='date'
                            control={control}
                            render={({field}) => (
                                <FormDatePicker label='Date' value={field.value} onChange={field.onChange} options={fieldState('date')} />
                            )}
                        />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <Controller
                            name='time'
                            control={control}
                            render={({field}) => (
                                <FormTimePicker label='Time' Icon={ScheduleOutlined} value={field.value} onChange={field.onChange}
                                    options={fieldState('time')} />
                            )}
                        />
                    </Grid>
                </Grid>

                {effectiveIsWaitListMode ? (
                    <Grid container spacing={1.5}>
                        <Grid size={{xs: 6}}>{guestsCountField}</Grid>
                        <Grid size={{xs: 6}}>{tagField}</Grid>
                    </Grid>
                ) : (
                    <>
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <Controller
                                    name='status'
                                    control={control}
                                    render={({field}) => (
                                        <FormField select label='Status' Icon={FlagOutlined} {...field} {...fieldState('status')}>
                                            <MenuItem value='free'>Free</MenuItem>
                                            <MenuItem value='reserved'>Reserved</MenuItem>
                                            <MenuItem value='occupied'>Occupied</MenuItem>
                                        </FormField>
                                    )}
                                />
                            </Grid>
                            <Grid size={{xs: 6}}>{guestsCountField}</Grid>
                        </Grid>
                        {tagField}
                    </>
                )}

                {isEventSelectionEnabled ? (
                    <Grid container spacing={1.5}>
                        <Grid size={{xs: 12, sm: 6}}>
                            <Controller
                                name='eventId'
                                control={control}
                                render={({field}) => (
                                    <FormField
                                        select
                                        label='Event'
                                        Icon={EventOutlined}
                                        required
                                        {...field}
                                        {...fieldState('eventId')}
                                        disabled={disabled || !isEventQueryReady}
                                        helperText={errors.eventId?.message || eventStateMessage}
                                        // Closed field is name-only; the date stays in the open menu options.
                                        slotProps={{select: {renderValue: (value) => events.find((event) => event.id === value)?.name ?? ''}}}
                                    >
                                        {events.map((event) => (
                                            <MenuItem key={event.id} value={event.id}>{formatEventOptionLabel(event)}</MenuItem>
                                        ))}
                                    </FormField>
                                )}
                            />
                        </Grid>
                        <Grid size={{xs: 12, sm: 6}}>{reservedByField}</Grid>
                    </Grid>
                ) : reservedByField}

                <FormField label='Notes' Icon={NotesOutlined} multiline rows={2} {...register('notes')} {...fieldState('notes')} />
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleteConfirmOpen}
                title='Delete Reservation?'
                deleting={isSubmitting}
                onClose={() => setDeleteConfirmOpen(false)}
                onConfirm={() => { void handleConfirmDelete(); }}
            >
                Are you sure you want to delete a reservation for
                {effectiveTableId ? <> the table <strong>{tableLabel}</strong></>
                    : guestProfile ? <> <strong>{guestProfile.firstName} {guestProfile.lastName}</strong></> : ' this guest'}
                ?
            </ConfirmDeleteDialog>
        </>
    );
}

export default ReservationFormDialog;
