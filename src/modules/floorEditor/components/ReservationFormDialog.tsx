import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {useForm, Controller} from 'react-hook-form';
import {z} from 'zod';
import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle, Divider,
    Grid,
    IconButton,
    LinearProgress,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import {Close as CloseIcon} from '@mui/icons-material';
import dayjs from 'dayjs';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import {TimePicker} from '@mui/x-date-pickers/TimePicker';

import {dialogSlotProps} from '@constants';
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

function createUserId(user: {uid: string} | null): string {
    return user?.uid ?? '';
}

const EMPTY_EVENTS: Event[] = [];

const formSchema = z.object({
    firstName: z.string().min(1, 'Required field'),
    lastName: z.string().min(1, 'Required field'),
    phoneNumber: z.string().default(''),
    email: z
        .string()
        .trim()
        .pipe(z.union([z.email('Enter a valid email address'), z.literal('')]))
        .default(''),
    date: z.string().min(1, 'Required field'),
    time: z.string().min(1, 'Required field'),
    guestsCount: z.coerce.number().int().min(1, 'Required field'),
    notes: z.string().optional().default(''),
    status: z.enum(['free', 'reserved', 'occupied']).default('reserved'),
    tag: z.string().optional().default(''),
    reservedBy: z.string().min(1, 'Required field'),
    eventId: z.string().default(''),
});

// Dialog-local form schema only — NOT a Firestore/data-layer schema change.
// The gate lives inside the factory so validation is never on while the field is hidden.
function createFormSchema(requireEvent: boolean) {
    return formSchema.superRefine((values, ctx) => {
        if (requireEvent && !values.eventId) {
            ctx.addIssue({code: 'custom', path: ['eventId'], message: 'Required field'});
        }
    });
}

// Map form status to reservation lifecycle status
// free → completed applies ONLY when the edited reservation is terminal
// (completed/cancelled/no_show) — live reservations edited to Free go through
// moveReservationToWaitingList() instead (table mode).
// reserved → confirmed, occupied → checked_in
const LIFECYCLE_STATUS: Record<string, ReservationStatus> = {
    free: 'completed',
    reserved: 'confirmed',
    occupied: 'checked_in',
};

type FormValues = z.infer<typeof formSchema>;

const TAG_OPTIONS = [
    {value: 'VIP', label: 'VIP'},
    {value: 'Birthday', label: 'Birthday'},
    {value: 'Bachelor Party', label: 'Bachelor Party'},
    {value: 'Celebration', label: 'Celebration'},
    {value: 'Special Request', label: 'Special Request'},
    {value: 'Walk-in', label: 'Walk-in'},
    {value: 'High Spender', label: 'High Spender'},
    {value: 'Regular', label: 'Regular'},
    {value: 'Influencer', label: 'Influencer'},
    {value: 'Blacklisted', label: 'Blacklisted'},
] as const;

const CREATE_DEFAULTS: FormValues = {
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    date: '',
    time: '',
    guestsCount: 1,
    notes: '',
    status: 'reserved',
    tag: '',
    reservedBy: '',
    eventId: '',
};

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
    // permission-gated route, so it re-checks the `reservations` DELETE bit
    // itself instead of trusting the caller: the Delete button is hidden when
    // the bit is absent, AND `handleConfirmDelete` re-asserts it before firing
    // the mutation (an already-open confirm dialog can outlive a permission
    // flip). Fail-closed: an unresolved role grants nothing.
    const {can} = usePermissionGate();
    const canDelete = can('reservations', PermissionAction.DELETE);

    const editFormValues = useMemo(() => {
        if (!effectiveReservation) return undefined;

        const statusMap: Record<string, 'free' | 'reserved' | 'occupied'> = {
            pending: 'reserved',
            confirmed: 'reserved',
            arrived: 'occupied',
            checked_in: 'occupied',
            cancelled: 'free',
            no_show: 'free',
            completed: 'free',
        };

        const tableStatus = statusMap[effectiveReservation.status] ?? 'free';

        return {
            firstName: guestProfile?.firstName ?? '',
            lastName: guestProfile?.lastName ?? '',
            phoneNumber: guestProfile?.phoneNumber ?? '',
            email: guestProfile?.email ?? '',
            date: effectiveReservation.date || '',
            time: effectiveReservation.time || '',
            guestsCount: effectiveReservation.guestsCount,
            notes: effectiveReservation.notes || '',
            status: tableStatus,
            tag: effectiveReservation.tag || '',
            reservedBy: effectiveReservation.reservedBy || '',
            eventId: effectiveReservation.eventId ?? '',
        };
    }, [effectiveReservation, guestProfile]);

    const resolver = useMemo(
        () => zodResolver(createFormSchema(isEventSelectionEnabled)),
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
        defaultValues: CREATE_DEFAULTS,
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
                ...CREATE_DEFAULTS,
                reservedBy: venueUsers.some((u) => u.id === userId) ? userId : '',
                date: dayjs().format('YYYY-MM-DD'),
                time: '00:00',
            });
        }
        prevOpenRef.current = open;
    }, [open, effectiveReservation, reset, userId, venueUsers]);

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
            } else if (isWaitListMode) {
                const guestId = await findOrCreateGuest.mutateAsync({
                    organizationId,
                    firstName: values.firstName.trim(),
                    lastName: values.lastName.trim(),
                    phoneNumber,
                    email: values.email.trim(),
                });

                const createData: CreateReservationInput = {
                    organizationId,
                    venueId,
                    // Enabled wait-list create: the form field is the ONLY source.
                    eventId: isEventSelectionEnabled ? values.eventId : eventId,
                    guestId,
                    status: 'waiting' as ReservationStatus,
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
            } else {
                if (values.status === 'free') {
                    setSubmitError('New reservations require a reserved or occupied table.');

                    return;
                }

                const guestId = await findOrCreateGuest.mutateAsync({
                    organizationId,
                    firstName: values.firstName.trim(),
                    lastName: values.lastName.trim(),
                    phoneNumber,
                    email: values.email.trim(),
                });

                const createData: CreateReservationInput = {
                    organizationId,
                    venueId,
                    eventId,
                    guestId,
                    tableId,
                    status: LIFECYCLE_STATUS[values.status] ?? 'confirmed',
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
    ]);

    const handleDelete = useCallback(() => {
        setDeleteConfirmOpen(true);
    }, []);

    // Field JSX (shared single definitions — reused across modes so there is
    // exactly ONE Guests and ONE Tag field on every render path).
    const guestsCountField = (
        <TextField
            label='Guests'
            type='number'
            {...register('guestsCount', {setValueAs: (v) => (v === '' ? '' : Number(v))})}
            fullWidth
            required
            size='small'
            error={!!errors.guestsCount}
            helperText={errors.guestsCount?.message}
            disabled={isSubmitting || isRO}
            slotProps={{
                htmlInput: {min: 1},
                inputLabel: {
                    ...(isEditMode ? {shrink: true} : {}),
                    sx: {fontSize: {xs: '0.8125rem', sm: '1rem'}},
                },
            }}
        />
    );

    const tagField = (
        <Controller
            name='tag'
            control={control}
            render={({field}) => (
                <TextField
                    label='Tag'
                    select
                    {...field}
                    fullWidth
                    size='small'
                    disabled={isSubmitting || isRO}
                    slotProps={{
                        select: {
                            MenuProps: {
                                anchorOrigin: {vertical: 'top', horizontal: 'left'},
                                transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                                slotProps: {paper: {sx: {maxHeight: 220}}},
                            },
                        },
                        ...(isEditMode ? {inputLabel: {shrink: true}} : {}),
                    }}
                >
                    {TAG_OPTIONS.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                        </MenuItem>
                    ))}
                </TextField>
            )}
        />
    );

    const statusField = (
        <Controller
            name='status'
            control={control}
            render={({field}) => (
                <TextField
                    label='Status'
                    select
                    {...field}
                    fullWidth
                    size='small'
                    disabled={isSubmitting || isRO}
                    error={!!errors.status}
                    helperText={errors.status?.message}
                    slotProps={isEditMode ? {inputLabel: {shrink: true}} : undefined}
                >
                    <MenuItem value='free'>Free</MenuItem>
                    <MenuItem value='reserved'>Reserved</MenuItem>
                    <MenuItem value='occupied'>Occupied</MenuItem>
                </TextField>
            )}
        />
    );

    const reservedByField = (
        <Controller
            name='reservedBy'
            control={control}
            render={({field}) => (
                <>
                    <TextField
                        label='Reserved by'
                        select
                        {...field}
                        fullWidth
                        required
                        size='small'
                        disabled={isSubmitting || isRO || venueUsers.length === 0}
                        error={!!errors.reservedBy}
                        helperText={errors.reservedBy?.message || (venueUsers.length === 0 ? 'Add team members to enable this field.' : '')}
                        slotProps={{
                            select: {
                                MenuProps: {
                                    anchorOrigin: {vertical: 'top', horizontal: 'left'},
                                    transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                                    slotProps: {paper: {sx: {maxHeight: 220}}},
                                },
                            },
                            ...(isEditMode ? {inputLabel: {shrink: true}} : {}),
                        }}
                    >
                        {venueUsers.map((u) => (
                            <MenuItem key={u.id} value={u.id}>
                                {u.firstName} {u.lastName}
                            </MenuItem>
                        ))}
                    </TextField>
                </>
            )}
        />
    );

    const eventField = (
        <Controller
            name='eventId'
            control={control}
            render={({field}) => (
                <TextField
                    label='Event'
                    select
                    {...field}
                    onChange={(event) => field.onChange(event.target.value as string)}
                    fullWidth
                    required
                    size='small'
                    disabled={isSubmitting || isRO || !isEventQueryReady}
                    error={!!errors.eventId}
                    helperText={errors.eventId?.message || eventStateMessage}
                    slotProps={{
                        select: {
                            // Closed field is name-only; the date stays in the open menu options.
                            renderValue: (value) => events.find((event) => event.id === value)?.name ?? '',
                            MenuProps: {
                                anchorOrigin: {vertical: 'top', horizontal: 'left'},
                                transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                                slotProps: {paper: {sx: {maxHeight: 220}}},
                            },
                        },
                        ...(isEditMode ? {inputLabel: {shrink: true}} : {}),
                    }}
                >
                    {events.map((event) => (
                        <MenuItem key={event.id} value={event.id}>
                            {formatEventOptionLabel(event)}
                        </MenuItem>
                    ))}
                </TextField>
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

    return (
        <>
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}
        >
            {isSubmitting && (
                <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10}} />
            )}

            <DialogTitle sx={{px: 3, pt: 2.5}}>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    <Box>
                        <Typography
                            variant='h5'
                            sx={{fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.02em'}}
                        >
                            {isEditMode ? 'Edit Reservation' : (effectiveIsWaitListMode ? 'Add to Wait List' : 'New Reservation')}
                        </Typography>
                        {effectiveTableId ? (
                            <Typography variant='body2' sx={{mt: 0.25}}>
                                <Typography component='span' variant='body2' color='text.secondary'>
                                    Table{' — '}
                                </Typography>
                                <Typography component='span' variant='body2' sx={{color: '#7C5CFC', fontWeight: 600}}>
                                    {tableLabel}
                                </Typography>
                            </Typography>
                        ) : effectiveIsWaitListMode ? (
                            <Typography variant='body2' sx={{mt: 0.25, color: '#8B5CF6', fontWeight: 600}}>
                                Wait List — No table assigned
                            </Typography>
                        ) : null}
                    </Box>
                    <IconButton onClick={onClose} size='small' disabled={isSubmitting} sx={{color: 'text.disabled'}}>
                        <CloseIcon />
                    </IconButton>
                </Box>
            </DialogTitle>

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <DialogContent sx={{px: 1.5, py: 1}}>
                    {submitError && (
                        <Alert
                            severity='error'
                            sx={(t) => ({
                                mb: 4,
                                borderRadius: 1.5,
                                color: 'text.primary',
                                border: '1px solid',
                                borderColor: 'rgba(239, 68, 68, 0.45)',
                                bgcolor: 'rgba(239, 68, 68, 0.10)',
                                boxShadow: `0 2px 16px ${t.palette.error.main}55`,
                                '& .MuiAlert-icon': {
                                    color: 'error.light',
                                    fontSize: 22,
                                },
                                '& .MuiAlert-message': {
                                    fontSize: '0.8125rem',
                                    lineHeight: 1.5,
                                    py: 0,
                                },
                                '& .MuiAlert-action': {
                                    paddingTop: 0,
                                },
                            })}
                            onClose={() => setSubmitError(null)}
                        >
                            {submitError}
                        </Alert>
                    )}

                    <Stack spacing={1.5}>
                        {/* Name row — grouped First + Last */}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='First Name'
                                    {...register('firstName')}
                                    fullWidth
                                    required
                                    size='small'
                                    error={!!errors.firstName}
                                    helperText={errors.firstName?.message}
                                    autoFocus={!isEditMode}
                                    slotProps={isEditMode ? {inputLabel: {shrink: true}} : undefined}
                                    disabled={isSubmitting || isRO}
                                />
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <TextField
                                    label='Last Name'
                                    {...register('lastName')}
                                    fullWidth
                                    required
                                    size='small'
                                    error={!!errors.lastName}
                                    helperText={errors.lastName?.message}
                                    slotProps={isEditMode ? {inputLabel: {shrink: true}} : undefined}
                                    disabled={isSubmitting || isRO}
                                />
                            </Grid>
                        </Grid>

                        {/* Contact row — Phone Number + optional Email */}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 12, sm: 6}}>
                                <TextField
                                    label='Phone Number'
                                    {...register('phoneNumber')}
                                    fullWidth
                                    size='small'
                                    placeholder='+1 (555) 000-0000'
                                    slotProps={isEditMode ? {inputLabel: {shrink: true}} : undefined}
                                    disabled={isSubmitting || isRO}
                                />
                            </Grid>
                            <Grid size={{xs: 12, sm: 6}}>
                                <TextField
                                    label='Email'
                                    {...register('email')}
                                    fullWidth
                                    size='small'
                                    error={!!errors.email}
                                    helperText={errors.email?.message}
                                    slotProps={isEditMode ? {inputLabel: {shrink: true}} : undefined}
                                    disabled={isSubmitting || isRO}
                                />
                            </Grid>
                        </Grid>

                        {/* Date + Time — grouped row */}
                        <Grid container spacing={1.5} sx={{flexWrap: 'nowrap'}}>
                            <Grid size={{xs: 7}} sx={{minWidth: 0, overflow: 'visible'}}>
                                <Controller
                                    name='date'
                                    control={control}
                                    render={({field}) => (
                                        <DatePicker
                                            label='Date'
                                            value={field.value ? dayjs(field.value, 'YYYY-MM-DD') : null}
                                            onChange={(newValue) => {
                                                field.onChange(newValue ? newValue.format('YYYY-MM-DD') : '');
                                            }}
                                            format='DD/MMM/YYYY'
                                            closeOnSelect
                                            slotProps={{
                                                textField: {
                                                    disabled: isSubmitting || isRO,
                                                    size: 'small',
                                                    fullWidth: true,
                                                    required: true,
                                                    error: !!errors.date,
                                                    helperText: errors.date?.message,
                                                    sx: {
                                                        '& .MuiOutlinedInput-root': {
                                                            fontSize: {xs: '0.75rem', sm: '0.875rem'},
                                                            cursor: 'pointer',
                                                        },
                                                        '& .MuiOutlinedInput-input': {
                                                            WebkitTextFillColor: 'inherit',
                                                            paddingRight: {xs: '4px', sm: '8px'},
                                                        },
                                                        '& .MuiInputAdornment-root': {
                                                            marginLeft: {xs: '2px', sm: '8px'},
                                                        },
                                                    },
                                                    ...(isEditMode ? {slotProps: {inputLabel: {shrink: true}}} : {}),
                                                },
                                                openPickerButton: {
                                                    size: 'small',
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
                            <Grid size={{xs: 5}} sx={{minWidth: 0, overflow: 'visible'}}>
                                <Controller
                                    name='time'
                                    control={control}
                                    render={({field}) => (
                                        <TimePicker
                                            label='Time'
                                            value={field.value ? dayjs(field.value, 'HH:mm') : null}
                                            onChange={(newValue) => {
                                                field.onChange(newValue ? newValue.format('HH:mm') : '');
                                            }}
                                            ampm={false}
                                            closeOnSelect
                                            slotProps={{
                                                textField: {
                                                    disabled: isSubmitting || isRO,
                                                    size: 'small',
                                                    fullWidth: true,
                                                    required: true,
                                                    error: !!errors.time,
                                                    helperText: errors.time?.message,
                                                    sx: {
                                                        '& .MuiOutlinedInput-root': {
                                                            fontSize: {xs: '0.75rem', sm: '0.875rem'},
                                                            cursor: 'pointer',
                                                        },
                                                        '& .MuiOutlinedInput-input': {
                                                            WebkitTextFillColor: 'inherit',
                                                            paddingRight: {xs: '4px', sm: '8px'},
                                                        },
                                                        '& .MuiInputAdornment-root': {
                                                            marginLeft: {xs: '2px', sm: '8px'},
                                                        },
                                                    },
                                                    ...(isEditMode ? {slotProps: {inputLabel: {shrink: true}}} : {}),
                                                },
                                                openPickerButton: {
                                                    size: 'small',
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

                        {/* Wait-list mode: Guests + Tag inline (Tag wider); table mode: Tag full-width */}
                        {effectiveIsWaitListMode ? (
                            <Grid container spacing={1.5}>
                                <Grid size={{xs: 4}}>
                                    {guestsCountField}
                                </Grid>
                                <Grid size={{xs: 8}}>
                                    {tagField}
                                </Grid>
                            </Grid>
                        ) : (
                            tagField
                        )}

                        {/* Normal mode (has table): Status + Guests — UNCHANGED */}
                        {!effectiveIsWaitListMode && (
                            <Grid container spacing={1.5}>
                                <Grid size={{xs: 6}}>
                                    {statusField}
                                </Grid>
                                <Grid size={{xs: 6}}>
                                    {guestsCountField}
                                </Grid>
                            </Grid>
                        )}

                        {/* Event + Reserved By — Event left at sm+, stacked at xs */}
                        {isEventSelectionEnabled ? (
                            <Grid container spacing={1.5}>
                                <Grid size={{xs: 12, sm: 6}}>{eventField}</Grid>
                                <Grid size={{xs: 12, sm: 6}}>{reservedByField}</Grid>
                            </Grid>
                        ) : (
                            reservedByField
                        )}

                        <TextField
                            label='Special request'
                            {...register('notes')}
                            fullWidth
                            multiline
                            rows={2}
                            size='small'
                            disabled={isSubmitting || isRO}
                            slotProps={isEditMode ? {inputLabel: {shrink: true}} : undefined}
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
                    <Box sx={{display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'}}}>
                        {/* Hidden, not disabled — a read-only viewer is never offered a
                            delete they may not perform. */}
                        {isEditMode && canDelete && !isRO && (
                            <Button
                                onClick={handleDelete}
                                variant='outlined'
                                color='error'
                                disabled={isSubmitting}
                                size='small'
                                fullWidth
                            >
                                Delete
                            </Button>
                        )}
                        <Button onClick={onClose} variant='outlined' disabled={isSubmitting} size='small' fullWidth>
                            Cancel
                        </Button>
                        {!isRO && (
                            <Button
                                type='submit'
                                variant='contained'
                                disabled={isSubmitting || (isEditMode ? !isDirty : !isValid)}
                                size='small'
                                fullWidth
                            >
                                {isSubmitting ? 'Saving...' : isEditMode ? 'Save' : 'Create'}
                            </Button>
                        )}
                    </Box>
                </DialogActions>
            </form>
        </Dialog>

        {/* ── Delete Confirmation Dialog ── */}
        <Dialog
            open={deleteConfirmOpen}
            onClose={() => { if (!isSubmitting) setDeleteConfirmOpen(false); }}
            maxWidth='xs'
            fullWidth
            slotProps={dialogSlotProps}
        >
            <DialogTitle>
                <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                    Delete Reservation?
                    <IconButton
                        onClick={() => { if (!isSubmitting) setDeleteConfirmOpen(false); }}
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
                    Are you sure you want to delete a reservation for
                    {effectiveTableId ? <> the table <strong>{tableLabel}</strong></>
                        : guestProfile ? <> <strong>{guestProfile?.firstName} {guestProfile?.lastName}</strong></> : '-'}
                    ?
                </Typography>
                {submitError ? <Alert severity='error'>{submitError}</Alert> : null}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button
                    onClick={() => setDeleteConfirmOpen(false)}
                    variant='outlined'
                    size='small'
                    disabled={isSubmitting}
                >
                    Cancel
                </Button>
                <Button
                    onClick={handleConfirmDelete}
                    variant='outlined'
                    color='error'
                    size='small'
                    disabled={isSubmitting}
                >
                    {isSubmitting ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </Dialog>
        </>
    );
}

export default ReservationFormDialog;
