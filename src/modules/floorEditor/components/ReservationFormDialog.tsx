import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {Grid, MenuItem} from '@mui/material';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import EventSeatOutlined from '@mui/icons-material/EventSeatOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import dayjs from 'dayjs';

import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import FormDatePicker from '@modules/app/components/FormDatePicker';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import LaterFields from '@modules/app/components/LaterFields';
import {zodResolver} from '@utils/zodResolver';
import {useFindOrCreateGuest, useGuest, useUpdateGuest} from '@/hooks/guests.hooks';
import {useHasAppeared} from '@/hooks/useHasAppeared';
import {useUser, useUsersByOrganization} from '@/hooks/users.hooks';
import {useVenue} from '@/hooks/venues.hooks';
import {useCreateReservationWithTableAssignment, useUpdateReservation, useDeleteReservation, useMoveReservationToWaitingList, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {SLOW_SAVE_NOTICE, useLeavableSave} from '@/hooks/useLeavableSave';
import {useReservationAccess} from '@/hooks/useReservationAccess';
import {rememberSeen, useSeenRecord} from '@/hooks/useSeenRecord';
import {PermissionAction} from '@/utils/permission';
import {useAppSelector} from '@/redux/hooks';
import {selectUser} from '@/redux/authentication/authenticationSelectors';
import type {CreateReservationInput, Event, GuestProfile, ScheduleReservation, ReservationTag, UpdateGuestProfileInput, ExtraReservationUpdates} from '@/types/firestore';
import type {ReservationFormDialogProps} from '@modules/floorEditor/types';
import {useEventsByVenue} from '@/hooks/events.hooks';
import {isGuestPresent} from '@/utils/operations';
import ReservationFormActions from '@modules/floorEditor/components/ReservationFormActions';
import {useScheduledGuests} from '@modules/floorEditor/hooks/useScheduledGuests';
import {formatEventOptionLabel, selectDefaultEventId} from '@modules/floorEditor/utils/eventSelection';
import {
    createReservationFormSchema, FIELD_BEHIND, LIFECYCLE_STATUS, RESERVATION_FORM_DEFAULTS, toReservationFormValues, toScheduledGuestFormValues, toStoredStatus,
} from '@modules/floorEditor/utils/reservationForm';
import type {ReservationFormValues as FormValues} from '@modules/floorEditor/utils/reservationForm';
import GuestContactFields from '@modules/reservations/components/GuestContactFields';
import ReservationDialogDetail from '@modules/reservations/components/ReservationDialogDetail';
import ReservationTagField from '@modules/reservations/components/ReservationTagField';
import ScheduledReservationField from '@modules/reservations/components/ScheduledReservationField';
import {explainColleagueChange} from '@modules/reservations/utils/colleagueChanges';
import {moveServiceBooking} from '@modules/reservations/schedule/utils/bookingTimes';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {NOT_SAVED_NOTICE, useUnconfirmedReservation} from '@/hooks/useUnconfirmedReservation';

function createUserId(user: {uid: string} | null): string {
    return user?.uid ?? '';
}

/** `null` takes a saved tag away. */
const toTag = (tag: string) => (tag || null) as ReservationTag | null;

const EMPTY_EVENTS: Event[] = [];

interface ReservationFormProps extends ReservationFormDialogProps {
    /** The form is closed while its save still waits for the connection. */
    onLeave: () => void;
}

/** Pages keep this dialog mounted. After leaving a waiting save, the next booking gets a form that knows nothing of it. */
function ReservationFormDialog(props: ReservationFormDialogProps): React.JSX.Element {
    const [form, setForm] = useState({id: 0, isLeft: false});

    if (form.isLeft && !props.open) setForm({id: form.id + 1, isLeft: false});

    return <ReservationForm key={form.id} {...props} onLeave={() => setForm({...form, isLeft: true})} />;
}

function ReservationForm({
    open,
    onClose,
    tableLabel = '',
    tableId,
    eventId,
    venueId,
    organizationId,
    existingReservation,
    readOnly: isRO = false,
    enableEventSelection = false,
    initialDate,
    initialTime,
    permissionResource = 'reservations',
    onSaved,
    onDeleted,
    onLeave,
}: ReservationFormProps): React.JSX.Element {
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
    // A closing form keeps what it was opened with: the page may already pass something else.
    const effectiveReservation = open ? existingReservation : cachedReservationRef.current;
    const effectiveIsEditMode = !!effectiveReservation;

    // Cache last valid tableId so the dialog header/layout doesn't flash wait-list
    // mode during the close animation when the parent clears tableId.
    // Mirror the existing reservation cache: pin when open, preserve when closed.
    // Uses `open ? tableId : cached` (not `??`) so a reopen-create with tableId=undefined
    // correctly shows wait-list mode on the first frame instead of inheriting a stale cache.
    const cachedTableIdRef = useRef(tableId);
    const cachedTableLabelRef = useRef(tableLabel);
    useLayoutEffect(() => {
        if (open) {
            cachedTableIdRef.current = tableId;
            cachedTableLabelRef.current = tableLabel;
        }
    }, [open, tableId, tableLabel]);
    // Display-time table context — pinned to the open snapshot so the header/layout
    // stays in the mode the dialog was opened with through the close fade-out.
    const effectiveTableId = open ? tableId : cachedTableIdRef.current;
    const effectiveTableLabel = open ? tableLabel : cachedTableLabelRef.current;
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
    const updateServiceReservation = useUpdateServiceReservation();
    const deleteReservation = useDeleteReservation();
    const moveReservationToWaitingList = useMoveReservationToWaitingList();

    const {data: guestProfile} = useGuest(effectiveReservation?.guestId);
    const updateGuest = useUpdateGuest();

    // Pages keep this dialog around while it is closed. The lower part names the team, and asking at once would hold up the opening.
    const {data: users, isLoading: isTeamLoading} = useUsersByOrganization(useHasAppeared(open) ? organizationId : null);
    const {data: venue} = useVenue(venueId);
    const {data: owner} = useUser(venue?.ownerId);
    const venueUsers = useMemo(() => {
        const members = new Map((users ?? [])
            .filter((u) => u.isActive && (u.venueIds.includes(venueId) || u.id === venue?.ownerId))
            .map((u) => [u.id, u]));

        if (owner?.isActive && owner.id === venue?.ownerId) members.set(owner.id, owner);

        return [...members.values()];
    }, [users, venueId, venue?.ownerId, owner]);

    // The dialog is opened from table clicks (a READ affordance), never from a
    // permission-gated route, so it re-checks the page's DELETE bit
    // itself instead of trusting the caller: the Delete button is hidden when
    // the bit is absent, AND `handleConfirmDelete` re-asserts it before firing
    // the mutation (an already-open confirm dialog can outlive a permission
    // flip). Fail-closed: an unresolved role grants nothing.
    const {can} = usePermissionGate();
    const canDelete = can(permissionResource, PermissionAction.DELETE);
    // Seating a booked guest changes an existing reservation, so it takes UPDATE.
    const {canUpdate} = useReservationAccess();
    const scheduled = useScheduledGuests({
        open, enabled: !isEditMode && !effectiveIsWaitListMode && !isRO && canUpdate, eventId, organizationId, venue,
    });

    const editFormValues = useMemo(
        () => effectiveReservation && toReservationFormValues(effectiveReservation, guestProfile),
        [effectiveReservation, guestProfile]
    );

    const schema = useMemo(() => createReservationFormSchema(isEventSelectionEnabled), [isEventSelectionEnabled]);
    const resolver = useMemo(() => zodResolver(schema), [schema]);

    // A colleague can change this booking while the form is open: that only updates the fields nobody touched here.
    const filledWithRef = useRef<string | undefined>(undefined);
    const isSameBooking = open && effectiveIsEditMode && filledWithRef.current === effectiveReservation?.id;
    const {
        register,
        handleSubmit,
        control,
        reset,
        getFieldState,
        getValues,
        setValue,
        formState: {errors, isDirty, isSubmitting: isSaving},
    } = useForm<FormValues>({
        resolver,
        mode: 'onChange',
        defaultValues: RESERVATION_FORM_DEFAULTS,
        values: editFormValues,
        // Never for a new booking: it would start with the guest and the tag of the one before.
        // `keepDirty` keeps Save in use, because there is still something to save.
        resetOptions: {keepDirty: isSameBooking, keepDirtyValues: isSameBooking},
    });

    useEffect(() => {
        filledWithRef.current = open ? effectiveReservation?.id : undefined;
    }, [open, effectiveReservation?.id]);

    const isBeingChanged = useCallback((key: string) => (FIELD_BEHIND[key] ?? []).some((name) => getFieldState(name).isDirty), [getFieldState]);
    const seenBooking = useSeenRecord(open ? effectiveReservation : undefined, isBeingChanged);
    const seenGuest = useSeenRecord(open ? guestProfile : undefined, isBeingChanged);

    // One save takes several steps, from finding the guest to writing the booking. `isSaving` covers all of them:
    // between two steps no mutation is pending, and a second tap would book the same guests twice.
    const isSubmitting = isSaving || createReservationWithTableAssignment.isPending || updateReservation.isPending || updateServiceReservation.isPending || moveReservationToWaitingList.isPending || deleteReservation.isPending || updateGuest.isPending;
    const {canLeave, hasLeft} = useLeavableSave(isSubmitting && !deleteReservation.isPending);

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

    // What was typed before a booked guest was chosen, given back when the choice is undone.
    const typedValuesRef = useRef<FormValues | null>(null);
    /** The profile the contact fields were filled from. A later one would make fields nobody touched look emptied, and erase them. */
    const chosenGuestRef = useRef<GuestProfile | undefined>(undefined);
    const seenScheduledRef = useRef<ScheduleReservation | undefined>(undefined);

    const selectScheduled = (id: string | null) => {
        const next = scheduled.reservations.find((item) => item.id === id) ?? null;

        if (next) {
            if (!scheduled.selected) typedValuesRef.current = getValues();
            chosenGuestRef.current = scheduled.guestOf(next);
            seenScheduledRef.current = next;
            const values = toScheduledGuestFormValues(next, scheduled.timeZone, chosenGuestRef.current);

            reset({...values, reservedBy: values.reservedBy || getValues('reservedBy')});
        } else if (scheduled.selected && typedValuesRef.current) {
            reset(typedValuesRef.current);
        }
        scheduled.setSelected(next);
    };

    const [submitError, setSubmitError] = useState<ShownError | null>(null);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

    /** Gives the table to a guest who is already booked. The reservation keeps its kind: day to day stays day to day. */
    const seatScheduledGuest = async (reservation: ScheduleReservation, values: FormValues) => {
        const guest = chosenGuestRef.current;
        const contact = {phoneNumber: values.phoneNumber.trim() || null, email: values.email.trim()};

        if (guest && (contact.phoneNumber !== (guest.phoneNumber ?? null) || contact.email !== (guest.email ?? ''))) {
            await updateGuest.mutateAsync({guestId: guest.id, data: contact, seen: guest});

            if (hasLeft.current) return;
        }

        const data = {
            tableId,
            status: LIFECYCLE_STATUS[values.status],
            guestsCount: values.guestsCount,
            notes: values.notes,
            reservedBy: values.reservedBy,
            tag: toTag(values.tag),
        };

        if (reservation.bookingType === 'service') {
            await updateServiceReservation.mutateAsync({
                reservationId: reservation.id,
                data: {...data, ...moveServiceBooking(reservation, values.date, values.time, {...venue, timeZone: scheduled.timeZone})},
                assignScheduled: {organizationId, venueId},
                seen: seenScheduledRef.current,
            });

            return;
        }

        await updateReservation.mutateAsync({
            reservationId: reservation.id,
            data: {...data, date: values.date, time: values.time},
            assignScheduled: {organizationId, venueId, eventId},
            seen: seenScheduledRef.current,
        });
    };

    const finish = () => {
        // By now the page may show the form of another booking, which must stay open.
        if (hasLeft.current) return;

        onSaved?.();
        onClose();
    };

    const unconfirmed = useUnconfirmedReservation({onFound: finish, onMissing: () => setSubmitError(NOT_SAVED_NOTICE)});
    const {forget} = unconfirmed;

    // This form stays mounted, also when the Back button closes it. The next guest has nothing to do with what went wrong before.
    useLayoutEffect(() => {
        if (!open) return;

        setSubmitError(null);
        forget();
    }, [open, forget]);

    const onSubmit = async (values: FormValues) => {
        if (!open) return;

        // Read-only mode hides the submit button; this is the belt to that
        // suspenders — Enter-key submit must be a no-op too, otherwise a
        // disabled form could still push a write the rules refuse.
        if (isRO) return;

        // Blocks Enter-key double-submit while a mutation is already pending
        if (isSubmitting) return;

        setSubmitError(null);

        const guestName = {firstName: values.firstName.trim(), lastName: values.lastName.trim()};
        const phoneNumber = values.phoneNumber.trim() || null;
        const email = values.email.trim();

        try {
            if (isEditMode && existingReservation) {
                // Update guest profile if names or phone number changed
                if (guestProfile) {
                    const guestUpdates: UpdateGuestProfileInput = {};

                    if (guestName.firstName !== guestProfile.firstName) {
                        guestUpdates.firstName = guestName.firstName;
                    }

                    if (guestName.lastName !== guestProfile.lastName) {
                        guestUpdates.lastName = guestName.lastName;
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
                            editedBookingId: existingReservation.id,
                            seen: seenGuest.current,
                        });

                        if (hasLeft.current) return;
                    }
                }

                const seen = seenBooking.current ?? existingReservation;
                const isTerminalOrigin =
                    existingReservation.status === 'completed' ||
                    existingReservation.status === 'cancelled' ||
                    existingReservation.status === 'no_show';

                // Free puts guests who have not come yet (pending/confirmed, or the
                // legacy waiting bug-state with a tableId) back on the waiting list.
                // Guests who were at the table have left, so they are completed via
                // LIFECYCLE_STATUS (free → completed), as is a reservation that had
                // ended before: neither is waiting for a table any more.
                if (!isWaitListMode && values.status === 'free' && !isTerminalOrigin && !isGuestPresent(existingReservation)) {
                    const extraUpdates: ExtraReservationUpdates = {
                        guestName,
                        guestsCount: values.guestsCount,
                        notes: values.notes || '',
                        date: values.date,
                        time: values.time,
                        tag: toTag(values.tag),
                    };

                    if (values.reservedBy) {
                        extraUpdates.reservedBy = values.reservedBy;
                    }

                    // ONE reservation write: detach (status: 'waiting', tableId: null)
                    // + same-submit non-lifecycle field edits in a single updateDoc
                    await moveReservationToWaitingList.mutateAsync({
                        reservationId: existingReservation.id,
                        extraUpdates,
                        seen,
                    });
                } else {
                    const updateData: Record<string, unknown> = {
                        guestName,
                        guestsCount: values.guestsCount,
                        notes: values.notes || '',
                        date: values.date,
                        time: values.time,
                        tag: toTag(values.tag),
                    };

                    if (values.reservedBy) {
                        updateData.reservedBy = values.reservedBy;
                    }

                    // Don't map status in wait-list mode — no status field in form
                    if (!isWaitListMode) {
                        updateData.status = toStoredStatus(values.status, seen);

                        // A colleague may have taken them off the table that this form is about.
                        if (values.status !== 'free') updateData.tableId = seen.tableId ?? tableId;
                    }

                    await updateReservation.mutateAsync({
                        reservationId: existingReservation.id,
                        data: updateData,
                        seen,
                    });
                }
            } else {
                if (!isWaitListMode && values.status === 'free') {
                    setSubmitError('New reservations require a reserved or occupied table.');

                    return;
                }

                if (scheduled.active) {
                    if (!scheduled.selected) {
                        setSubmitError('Select a scheduled reservation.');

                        return;
                    }

                    await seatScheduledGuest(scheduled.selected, values);
                    finish();

                    return;
                }

                const guestId = await findOrCreateGuest.mutateAsync({
                    organizationId,
                    ...guestName,
                    phoneNumber,
                    email,
                });

                if (hasLeft.current) return;

                const createData: CreateReservationInput = {
                    organizationId,
                    venueId,
                    eventId: isWaitListMode && isEventSelectionEnabled ? values.eventId : eventId,
                    guestId,
                    guestName,
                    ...(!isWaitListMode ? {tableId} : {}),
                    status: isWaitListMode ? 'waiting' : LIFECYCLE_STATUS[values.status] ?? 'confirmed',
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

            finish();
        } catch (err) {
            unconfirmed.remember(err);
            rememberSeen(err, seenBooking, seenGuest, seenScheduledRef, chosenGuestRef);
            setSubmitError(toShownError(explainColleagueChange(err, {
                timeZone: scheduled.timeZone,
                table: (id) => id === tableId ? tableLabel : undefined,
                person: (id) => venueUsers.filter((member) => member.id === id).map(({firstName, lastName}) => `${firstName} ${lastName}`)[0],
            }), existingReservation ? 'change-reservation' : scheduled.active ? 'assign-table' : 'create-reservation'));
        }
    };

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
                    helperText={errors.reservedBy?.message || (venueUsers.length ? '' : isTeamLoading ? 'Loading the team…' : 'Add team members to enable this field.')}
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
            onDeleted?.();
        } catch (err) {
            setDeleteConfirmOpen(false);
            setSubmitError(toShownError(err, 'delete-reservation'));
        }
    }, [existingReservation, deleteReservation, onClose, onDeleted, canDelete, isRO]);

    const handleClose = () => {
        if (isSubmitting && !canLeave) return;

        if (canLeave) {
            hasLeft.current = true;
            onLeave();
        }

        onClose();
    };

    return (
        <>
            <FormDialog
                open={open}
                title={isEditMode ? 'Edit Reservation' : (effectiveIsWaitListMode ? 'Add to Wait List' : 'New Reservation')}
                description={<ReservationDialogDetail waitList={effectiveIsWaitListMode} tableLabel={effectiveTableLabel} />}
                avatar={<GradientAvatar><EventSeatOutlined /></GradientAvatar>}
                busy={isSubmitting}
                closeDisabled={isSubmitting && !canLeave}
                notice={canLeave ? SLOW_SAVE_NOTICE : undefined}
                error={submitError}
                errorAction={unconfirmed.action}
                onErrorClose={() => setSubmitError(null)}
                onClose={handleClose}
                onSubmit={handleSubmit(onSubmit)}
                actions={(
                    <ReservationFormActions
                        control={control}
                        schema={schema}
                        editing={isEditMode}
                        submitting={isSubmitting}
                        saveDisabled={isSubmitting || (isEditMode ? !isDirty : scheduled.active && !scheduled.selected)}
                        canLeave={canLeave}
                        readOnly={isRO}
                        onClose={handleClose}
                        // Hidden, not disabled: nobody is offered a delete they may not perform.
                        onDelete={canDelete ? () => setDeleteConfirmOpen(true) : undefined}
                    />
                )}
            >
                {scheduled.offered && (
                    <ScheduledReservationField
                        checked={scheduled.active}
                        value={scheduled.value}
                        options={scheduled.options}
                        loading={scheduled.loading}
                        failed={scheduled.failed}
                        disabled={disabled}
                        onCheckedChange={(checked) => {
                            scheduled.setActive(checked);

                            if (!checked) selectScheduled(null);
                        }}
                        onSelect={selectScheduled}
                    />
                )}

                <GuestContactFields
                    hideNames={scheduled.active}
                    firstName={{...register('firstName'), ...fieldState('firstName'), autoFocus: !isEditMode}}
                    lastName={{...register('lastName'), ...fieldState('lastName')}}
                    phoneNumber={{...register('phoneNumber'), ...fieldState('phoneNumber')}}
                    email={{...register('email'), ...fieldState('email')}}
                />

                <LaterFields rows={3}>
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
                            <Grid container spacing={1.5}>
                                <Grid size={{xs: 6}}>{tagField}</Grid>
                                <Grid size={{xs: 6}}>{reservedByField}</Grid>
                            </Grid>
                        </>
                    )}

                    {isEventSelectionEnabled && (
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
                    )}
                    {effectiveIsWaitListMode && !isEventSelectionEnabled && reservedByField}

                    <FormField label='Notes' Icon={NotesOutlined} multiline rows={2} {...register('notes')} {...fieldState('notes')} />
                </LaterFields>
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleteConfirmOpen}
                title='Delete Reservation?'
                deleting={isSubmitting}
                onClose={() => setDeleteConfirmOpen(false)}
                onConfirm={() => { void handleConfirmDelete(); }}
            >
                Are you sure you want to delete a reservation for
                {effectiveTableId ? <> the table <strong>{effectiveTableLabel}</strong></>
                    : guestProfile ? <> <strong>{guestProfile.firstName} {guestProfile.lastName}</strong></> : ' this guest'}
                ?
            </ConfirmDeleteDialog>
        </>
    );
}

export default ReservationFormDialog;
