import {useEffect, useMemo, useRef, useState} from 'react';
import {Button, Grid, MenuItem} from '@mui/material';
import {
    BadgeOutlined, EventSeatOutlined, FlagOutlined, GroupsOutlined, NotesOutlined, ScheduleOutlined, TableRestaurantOutlined,
} from '@mui/icons-material';
import {z} from 'zod';

import AppBanner from '@modules/app/components/AppBanner';
import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDatePicker from '@modules/app/components/FormDatePicker';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormSection from '@modules/app/components/FormSection';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import {useFindOrCreateGuest, useUpdateGuest} from '@/hooks/guests.hooks';
import {useCreateServiceReservation, useDeleteServiceReservation, useUpdateReservation, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {useReservationAccess} from '@/hooks/useReservationAccess';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import {DEFAULT_STAY_MS} from '@/utils/operations';
import {venueLocalToInstant} from '@/utils/venue-time';
import type {Event, FloorMap, GuestProfile, ReservationStatus, ReservationTag, ScheduleReservation, ServiceReservation, TableStatus} from '@/types/firestore';
import type {RestaurantEditorDraft, ScheduleTable} from '@modules/reservations/schedule/types';
import {localInput, resolveInputInstant, sameBookingInstant, validBookingTimes} from '@modules/reservations/schedule/utils/bookingTimes';
import type {KnownInstants} from '@modules/reservations/schedule/utils/bookingTimes';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import GuestContactFields from '@modules/reservations/components/GuestContactFields';
import ReservationDialogDetail from '@modules/reservations/components/ReservationDialogDetail';
import ReservationTagField from '@modules/reservations/components/ReservationTagField';
import ScheduledReservationField from '@modules/reservations/components/ScheduledReservationField';
import {useSeatableReservations} from '@modules/reservations/hooks/useSeatableReservations';
import {toScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';

interface ScheduleReservationEditorProps {
    reservation?: ServiceReservation;
    organizationId: string;
    venueId: string;
    userId: string;
    serviceDate: string;
    timeZone: string;
    defaultTime: string;
    /** For a service that crosses midnight: a start before this time belongs to the following day. */
    nextDayBefore?: string;
    initialTableId?: string;
    bookingSource?: 'schedule' | 'floor' | 'list';
    floorMap?: FloorMap | null;
    canSelectTable?: boolean;
    canDelete?: boolean;
    /** Something to know about the table before booking it. */
    hint?: string;
    /** Event on this floor whose guests can be given the table too, on the work date it belongs to. */
    seatableEvent?: Event | null;
    seatableEventDate?: string;
    restoredDraft?: RestaurantEditorDraft;
    onPickTable?: (draft: RestaurantEditorDraft, startsAt: string, endsAt: string) => void;
    tables: ScheduleTable[];
    guests: GuestProfile[];
    operators: {id: string; label: string}[];
    onClose: () => void;
    onSaved?: (status: ReservationStatus) => void;
    onDeleted?: () => void;
}

const TABLE_RESERVATION_STATUS: Record<TableStatus, ReservationStatus> = {
    free: 'completed',
    reserved: 'confirmed',
    occupied: 'checked_in',
};

function tableStatusForReservation(status: ReservationStatus): TableStatus {
    if (status === 'checked_in') return 'occupied';

    if (ACTIVE_RESERVATION_STATUSES.includes(status)) return 'reserved';

    return 'free';
}

function ScheduleReservationEditor({
    reservation, organizationId, venueId, userId, serviceDate, timeZone, defaultTime, nextDayBefore, initialTableId, bookingSource = 'schedule', floorMap, canSelectTable, canDelete = false, hint, seatableEvent, seatableEventDate, restoredDraft, onPickTable, tables, guests, operators, onClose, onSaved, onDeleted,
}: ScheduleReservationEditorProps) {
    const create = useCreateServiceReservation();
    const update = useUpdateServiceReservation();
    const updateEventBooking = useUpdateReservation();
    const {canUpdate} = useReservationAccess();
    const remove = useDeleteServiceReservation();
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteError, setDeleteError] = useState('');
    const findGuest = useFindOrCreateGuest();
    const updateGuest = useUpdateGuest();
    const floorMode = Boolean(initialTableId);
    const scheduleMode = bookingSource === 'schedule' && !floorMode && !reservation;
    const listMode = bookingSource === 'list' && !floorMode;
    const addToWaitList = !reservation && (scheduleMode || listMode);
    const initialGuest = guests.find((guest) => guest.id === reservation?.guestId);
    const [useScheduled, setUseScheduled] = useState(false);
    const [scheduled, setScheduled] = useState<ScheduleReservation | null>(null);
    const [assignmentCommitted, setAssignmentCommitted] = useState(false);
    const [reservedBy, setReservedBy] = useState(restoredDraft?.reservedBy ?? (reservation?.reservedBy || userId));
    const [firstName, setFirstName] = useState(restoredDraft?.firstName ?? initialGuest?.firstName ?? '');
    const [lastName, setLastName] = useState(restoredDraft?.lastName ?? initialGuest?.lastName ?? '');
    const [phoneNumber, setPhoneNumber] = useState(restoredDraft?.phoneNumber ?? initialGuest?.phoneNumber ?? '');
    const [email, setEmail] = useState(restoredDraft?.email ?? initialGuest?.email ?? '');
    const [date, setDate] = useState(restoredDraft?.date ?? reservation?.serviceDate ?? serviceDate);
    const [initialInstants] = useState(() => {
        if (restoredDraft) return restoredDraft.initialInstants;

        if (reservation) return {start: reservation.startsAt, end: reservation.endsAt ?? ''};

        const start = venueLocalToInstant(startDateFor(serviceDate, defaultTime), defaultTime, timeZone);

        return {start, end: new Date(Date.parse(start) + DEFAULT_STAY_MS).toISOString()};
    });
    const [start, setStart] = useState(() => restoredDraft?.start ?? localInput(initialInstants.start, timeZone));
    const [end, setEnd] = useState(() => restoredDraft?.end ?? (initialInstants.end ? localInput(initialInstants.end, timeZone) : ''));
    const [knownInstants, setKnownInstants] = useState<KnownInstants>(restoredDraft?.knownInstants ?? initialInstants);
    const originalTableId = reservation?.tableId ?? initialTableId ?? '';
    const tableId = restoredDraft?.tableId ?? originalTableId;
    const [count, setCount] = useState(restoredDraft?.count ?? String(reservation?.guestsCount ?? 2));
    const [status, setStatus] = useState<ReservationStatus>(restoredDraft?.status ?? reservation?.status ?? (floorMode ? 'pending' : 'waiting'));
    const [tag, setTag] = useState<ReservationTag | null>(() => restoredDraft ? restoredDraft.tag ?? null : reservation?.tag ?? null);
    const [notes, setNotes] = useState(restoredDraft?.notes ?? reservation?.notes ?? '');
    const [error, setError] = useState('');
    const [initialValues] = useState(() => restoredDraft?.initialValues ?? ({
        firstName, lastName, phoneNumber, email, date, count: Number(count), status, tag, reservedBy, notes,
    }));
    const lastValidDate = useRef(date);
    /** Length of the booking, kept when only the start moves; `null` while it has no end. */
    const stayMs = useRef<number | null>(DEFAULT_STAY_MS);

    useEffect(() => {
        if (!start.slice(11)) return;

        if (!end) {
            stayMs.current = null;

            return;
        }

        try {
            const length = Date.parse(resolveInputInstant(end, timeZone, knownInstants.end)) - Date.parse(resolveInputInstant(start, timeZone, knownInstants.start));

            stayMs.current = length > 0 ? length : DEFAULT_STAY_MS;
        } catch {
            stayMs.current = DEFAULT_STAY_MS;
        }
    }, [start, end, knownInstants, timeZone]);

    const submitting = useRef(false);
    const assigned = useRef<string | null>(null);
    const previousDraft = useRef<{
        firstName: string; lastName: string; phoneNumber: string; email: string; date: string; start: string; end: string;
        count: string; status: ReservationStatus; tag: ReservationTag | null; notes: string; reservedBy: string; knownInstants: KnownInstants;
    } | null>(null);
    const canSeatScheduled = floorMode && !reservation && canUpdate;
    const eventOfDay = seatableEvent && seatableEventDate === date ? seatableEvent : null;
    const scheduledQuery = useSeatableReservations({
        enabled: canSeatScheduled, organizationId, venueId, timeZone, serviceDate: date || null, eventId: eventOfDay?.id ?? null, event: eventOfDay,
    });
    const pending = create.isPending || update.isPending || updateEventBooking.isPending || findGuest.isPending || updateGuest.isPending || remove.isPending;
    const {reservations: scheduledOptions, guestOf, guestsSettled} = scheduledQuery;
    /** Set while a guest of the event is seated here. They stay a guest of the event, which has no end per booking. */
    const eventBooking = scheduled && scheduled.bookingType !== 'service' ? scheduled : null;
    // Offered only with somebody to seat. It stays while in use, and when the bookings could not be read.
    const offerScheduled = canSeatScheduled && ((scheduledOptions.length > 0 && guestsSettled) || useScheduled || scheduledQuery.isError);
    const tableLabel = tables.find((table) => table.id === tableId)?.label;
    const timesValid = useMemo(() => validBookingTimes(date, start, end, timeZone, knownInstants), [date, start, end, timeZone, knownInstants]);
    const scheduledSelectionValid = Boolean(scheduled?.guestId && (
        (assignmentCommitted && assigned.current === scheduled.id) || scheduledOptions.some((item) => item.id === scheduled.id)
    ));
    const guestValid = useScheduled
        ? scheduledSelectionValid
        : Boolean(firstName.trim() && lastName.trim());
    const guestsCount = Number(count);
    const hasChanges = useMemo(() => !reservation ||
        firstName.trim() !== initialValues.firstName.trim() || lastName.trim() !== initialValues.lastName.trim() ||
        phoneNumber.trim() !== initialValues.phoneNumber.trim() || email.trim() !== initialValues.email.trim() ||
        date !== initialValues.date || guestsCount !== initialValues.count || status !== initialValues.status || tag !== (initialValues.tag ?? null) || tableId !== originalTableId ||
        reservedBy !== initialValues.reservedBy || notes !== initialValues.notes ||
        !sameBookingInstant(start, timeZone, knownInstants.start, initialInstants.start) ||
        (end || initialInstants.end ? !sameBookingInstant(end, timeZone, knownInstants.end, initialInstants.end) : false),
    [reservation, firstName, lastName, phoneNumber, email, date, guestsCount, status, tag, tableId, originalTableId, reservedBy, notes, initialValues,
        start, end, timeZone, knownInstants, initialInstants]);
    const canRelease = Boolean(reservation || (useScheduled && scheduled));
    const canSubmit = guestValid && timesValid && Number.isInteger(guestsCount) && guestsCount > 0 && Boolean(userId) &&
        (status !== 'completed' || canRelease) && hasChanges && !pending;

    function startDateFor(day: string, time: string): string {
        return nextDayBefore && time < nextDayBefore ? shiftScheduleDate(day, 1) : day;
    }

    function changeTableStatus(next: TableStatus) {
        if (!reservation && !tableId && !useScheduled && next === 'reserved') {
            setStatus('waiting');

            return;
        }
        // Restore the original legacy status when the displayed choice is reverted.
        const original = reservation?.status ?? scheduled?.status;
        setStatus(original && tableStatusForReservation(original) === next ? original : TABLE_RESERVATION_STATUS[next]);
    }

    function openTableMap() {
        if (!onPickTable || !timesValid) return;

        onPickTable({firstName, lastName, phoneNumber, email, date, start, end, count, status, tag, reservedBy, notes, tableId,
            knownInstants, initialInstants, initialValues},
        resolveInputInstant(start, timeZone, knownInstants.start), end ? resolveInputInstant(end, timeZone, knownInstants.end) : '');
    }

    function selectScheduled(next: ScheduleReservation | null) {
        if (next && !scheduled) {
            previousDraft.current = {firstName, lastName, phoneNumber, email, date, start, end, count, status, tag, notes, reservedBy, knownInstants};
        }
        setScheduled(next);

        if (!next) {
            const draft = previousDraft.current;

            if (draft) {
                setFirstName(draft.firstName); setLastName(draft.lastName); setPhoneNumber(draft.phoneNumber); setEmail(draft.email);
                setDate(draft.date); setStart(draft.start); setEnd(draft.end); setCount(draft.count);
                setStatus(draft.status); setTag(draft.tag); setNotes(draft.notes); setReservedBy(draft.reservedBy);
                setKnownInstants(draft.knownInstants);

                if (draft.date) lastValidDate.current = draft.date;
                previousDraft.current = null;
            }

            return;
        }

        const guest = next && guestOf(next);

        setFirstName(guest?.firstName ?? '');
        setLastName(guest?.lastName ?? '');
        setPhoneNumber(guest?.phoneNumber ?? '');
        setEmail(guest?.email ?? '');

        if (next) {
            const isService = next.bookingType === 'service';
            // Guests of an event after midnight belong to the work date before, like the event itself.
            const bookedDate = isService ? next.serviceDate : next.date.slice(0, 10);
            const day = !isService && date && bookedDate === shiftScheduleDate(date, 1) ? date : bookedDate;

            setDate(day);
            lastValidDate.current = day;
            setStart(isService ? localInput(next.startsAt, timeZone) : `${bookedDate}T${next.time}`);
            setEnd(isService && next.endsAt ? localInput(next.endsAt, timeZone) : '');
            setKnownInstants(isService ? {start: next.startsAt, end: next.endsAt ?? null} : {start: null, end: null});
            setCount(String(next.guestsCount));
            setStatus(next.status === 'waiting' ? 'confirmed' : next.status);
            setTag(next.tag ?? null);
            setNotes(next.notes ?? '');
            setReservedBy(next.reservedBy || userId);
        }
    }

    function scheduledOption(item: ScheduleReservation) {
        return toScheduledReservationOption(item, guestOf(item), timeZone);
    }

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();

        if (submitting.current || !canSubmit) return;
        submitting.current = true;
        setError('');

        try {
            if (!date || !start || !userId) throw new Error('Date, arrival time and signed-in user are required.');
            const guestsCount = Number(count);

            if (!Number.isInteger(guestsCount) || guestsCount < 1) throw new Error('Enter a valid guest count.');
            const table = tables.find((item) => item.id === tableId);

            if (status !== 'completed' && tableId && (!table || (!eventBooking && guestsCount > table.capacity))) throw new Error('The selected table cannot accommodate this party.');

            if (status === 'checked_in' && !tableId) throw new Error('Assign a table before checking in.');
            const [startDate] = start.split('T');
            const startsAt = resolveInputInstant(start, timeZone, knownInstants.start);
            const endsAt = end ? resolveInputInstant(end, timeZone, knownInstants.end) : null;

            if (endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) throw new Error('End time must be after start time.');

            if (startDate !== date && startDate !== shiftScheduleDate(date, 1)) {
                throw new Error('The booking must start on the service date or the following day.');
            }
            const data = {serviceDate: date, startsAt, endsAt, tableId: status === 'completed' ? null : tableId || null, guestsCount, status, notes, reservedBy};

            if (useScheduled && !scheduledSelectionValid) {
                throw new Error('Select an available scheduled reservation.');
            }
            const contact = {firstName: firstName.trim(), lastName: lastName.trim(), phoneNumber: phoneNumber.trim(), email: email.trim()};

            if (!useScheduled && (!contact.firstName || !contact.lastName)) throw new Error('Enter the guest’s first and last name.');

            if (contact.email && !z.email().safeParse(contact.email).success) throw new Error('Enter a valid email address.');
            const existing = reservation ?? (useScheduled ? scheduled : null);
            let selectedGuest = existing?.guestId;

            if (!selectedGuest) {
                selectedGuest = await findGuest.mutateAsync({organizationId, ...contact});
            }

            if (existing) {
                const assigning = useScheduled && !reservation && assigned.current !== existing.id;

                if (eventBooking) {
                    await updateEventBooking.mutateAsync({
                        reservationId: eventBooking.id,
                        data: {tableId: data.tableId, status, guestsCount, notes, reservedBy, date: startDate, time: start.slice(11), ...(tag ? {tag} : {})},
                        ...(assigning ? {assignScheduled: {organizationId, venueId, eventId: eventBooking.eventId}} : {}),
                    });
                } else {
                    await update.mutateAsync({reservationId: existing.id, data: {...data, tag},
                        ...(assigning ? {assignScheduled: {organizationId, venueId}} : {})});
                }

                if (assigning) {
                    assigned.current = existing.id;
                    setAssignmentCommitted(true);
                }
                const original = [scheduled && guestOf(scheduled), initialGuest].find((guest) => guest?.id === selectedGuest);
                const contactChanged = (original?.phoneNumber ?? '') !== contact.phoneNumber || (original?.email ?? '') !== contact.email;
                const nameChanged = !useScheduled && (!original || original.firstName !== contact.firstName || original.lastName !== contact.lastName);

                if (contactChanged || nameChanged) {
                    try {
                        await updateGuest.mutateAsync({guestId: selectedGuest,
                            data: useScheduled ? {phoneNumber: contact.phoneNumber, email: contact.email} : contact});
                    } catch {
                        throw new Error('Reservation saved, but guest details could not be updated. Please retry.');
                    }
                }
            } else {
                await create.mutateAsync({
                    ...data, ...(tag ? {tag} : {}), organizationId, venueId, guestId: selectedGuest, createdBy: userId,
                    bookingSource: floorMode ? 'floor' : bookingSource,
                });
            }

            if (onSaved) onSaved(status);
            else onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to save reservation.');
        } finally {
            submitting.current = false;
        }
    }

    function changeServiceDate(next: string) {
        if (next && lastValidDate.current) {
            const days = Math.round((Date.parse(next) - Date.parse(lastValidDate.current)) / 86_400_000);

            if (Number.isFinite(days)) {
                setStart((value) => value ? `${shiftScheduleDate(value.slice(0, 10), days)}${value.slice(10)}` : value);
                setEnd((value) => value ? `${shiftScheduleDate(value.slice(0, 10), days)}${value.slice(10)}` : value);

                if (days) setKnownInstants({start: null, end: null});
            }
        }

        if (next) lastValidDate.current = next;
        setDate(next);
    }

    function changeStartTime(time: string) {
        const day = date || lastValidDate.current;
        const startDate = nextDayBefore ? startDateFor(day, time) : start.slice(0, 10) || day;

        setStart(`${startDate}T${time}`);

        if (!time) {
            setEnd('');
            setKnownInstants({start: null, end: null});

            return;
        }

        try {
            const instant = venueLocalToInstant(startDate, time, timeZone);

            if (stayMs.current === null) {
                setKnownInstants({start: instant, end: null});

                return;
            }
            const endInstant = new Date(Date.parse(instant) + stayMs.current).toISOString();

            setEnd(localInput(endInstant, timeZone));
            setKnownInstants({start: instant, end: endInstant});
        } catch {
            setEnd('');
            setKnownInstants({start: null, end: null});
        }
    }

    function changeEndTime(time: string) {
        setKnownInstants((known) => ({...known, end: null}));

        if (!time || !start) {
            setEnd('');

            return;
        }

        const startDate = start.slice(0, 10);
        const endDate = time <= start.slice(11) ? shiftScheduleDate(startDate, 1) : startDate;

        setEnd(`${endDate}T${time}`);
    }

    async function confirmDelete() {
        if (!reservation || !canDelete || pending) return;
        setDeleteError('');

        try {
            await remove.mutateAsync(reservation.id);
            setDeleteOpen(false);
            onClose();
            onDeleted?.();
        } catch (cause) {
            setDeleteError(cause instanceof Error ? cause.message : 'Unable to delete reservation.');
        }
    }

    const handleClose = () => {
        if (!pending) onClose();
    };

    const tagField = (
        <ReservationTagField clearable value={tag ?? ''} disabled={pending}
            onChange={(event) => setTag((event.target.value as ReservationTag) || null)} />
    );
    const pickerOptions = {disabled: pending, error: false};
    const canAssignTable = bookingSource === 'schedule' && reservation && canSelectTable && onPickTable;

    return (
        <>
            <FormDialog
                open
                title={reservation ? 'Edit Reservation' : addToWaitList ? 'Add to Wait List' : 'New Reservation'}
                description={<ReservationDialogDetail waitList={addToWaitList} tableLabel={tableLabel} />}
                avatar={<GradientAvatar><EventSeatOutlined /></GradientAvatar>}
                busy={pending}
                closeDisabled={pending}
                error={error}
                onErrorClose={() => setError('')}
                onClose={handleClose}
                onSubmit={(event) => { void handleSubmit(event); }}
                actions={(
                    <EntityFormActions
                        editing={Boolean(reservation)}
                        submitting={pending}
                        saveDisabled={!canSubmit}
                        onClose={handleClose}
                        onDelete={canDelete ? () => { setDeleteError(''); setDeleteOpen(true); } : undefined}
                    />
                )}
            >
                {hint && <AppBanner severity='info'>{hint}</AppBanner>}
                {offerScheduled && (
                    <ScheduledReservationField
                        checked={useScheduled}
                        value={scheduled && scheduledOption(scheduled)}
                        options={scheduledOptions.map(scheduledOption)}
                        loading={scheduledQuery.isLoading}
                        failed={scheduledQuery.isError}
                        disabled={pending || assignmentCommitted}
                        onCheckedChange={(checked) => {
                            setUseScheduled(checked);

                            if (!checked) selectScheduled(null);
                        }}
                        onSelect={(id) => selectScheduled(scheduledOptions.find((item) => item.id === id) ?? null)}
                    />
                )}

                {canAssignTable && (
                    <FormSection
                        title='Table'
                        description={tableLabel ? `Assigned to ${tableLabel}` : 'Not assigned yet'}
                        Icon={TableRestaurantOutlined}
                        action={(
                            <Button variant='outlined' aria-label='Assign table' onClick={openTableMap}
                                disabled={pending || !floorMap || !timesValid || !Number.isInteger(guestsCount) || guestsCount < 1}
                                sx={{minHeight: 44, borderRadius: '12px', textTransform: 'none', fontWeight: 600}}>
                                {tableLabel ? 'Change' : 'Assign'}
                            </Button>
                        )}
                    />
                )}

                <GuestContactFields hideNames={useScheduled}
                    firstName={{value: firstName, onChange: (event) => setFirstName(event.target.value), disabled: pending}}
                    lastName={{value: lastName, onChange: (event) => setLastName(event.target.value), disabled: pending}}
                    phoneNumber={{value: phoneNumber, onChange: (event) => setPhoneNumber(event.target.value), disabled: pending}}
                    email={{value: email, onChange: (event) => setEmail(event.target.value), disabled: pending}}
                />

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        <FormDatePicker label='Work date' value={date} onChange={changeServiceDate} options={pickerOptions} />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <FormField label='Guests' Icon={GroupsOutlined} type='number' value={count} disabled={pending}
                            onChange={(event) => setCount(event.target.value)} slotProps={{htmlInput: {min: 1}}} />
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <FormTimePicker label={eventBooking ? 'Time' : 'Starts'} Icon={ScheduleOutlined} value={start.slice(11)} onChange={changeStartTime} closeOnAccept
                            options={pickerOptions} />
                    </Grid>
                    {!eventBooking && (
                        <Grid size={{xs: 6}}>
                            <FormTimePicker label='Ends' Icon={ScheduleOutlined} value={end.slice(11)} onChange={changeEndTime} closeOnAccept
                                options={{...pickerOptions, required: false}} />
                        </Grid>
                    )}
                </Grid>

                {floorMode && tagField}

                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}>
                        {scheduleMode || listMode ? tagField : (
                            <FormField select label='Status' Icon={FlagOutlined} value={tableStatusForReservation(status)} disabled={pending}
                                onChange={(event) => changeTableStatus(event.target.value as TableStatus)}>
                                <MenuItem value='free' disabled={!canRelease}>Free</MenuItem>
                                <MenuItem value='reserved'>Reserved</MenuItem>
                                <MenuItem value='occupied' disabled={!tableId}>Occupied</MenuItem>
                            </FormField>
                        )}
                    </Grid>
                    <Grid size={{xs: 6}}>
                        <FormField select label='Reserved by' Icon={BadgeOutlined} value={reservedBy} disabled={pending}
                            onChange={(event) => setReservedBy(event.target.value)}>
                            {!operators.some((operator) => operator.id === reservedBy) && <MenuItem value={reservedBy}>{reservedBy === userId ? 'Me' : 'Current assignee'}</MenuItem>}
                            {operators.map((operator) => <MenuItem key={operator.id} value={operator.id}>{operator.label}</MenuItem>)}
                        </FormField>
                    </Grid>
                </Grid>

                <FormField label='Notes' Icon={NotesOutlined} multiline rows={2} value={notes} disabled={pending}
                    onChange={(event) => setNotes(event.target.value)} />
            </FormDialog>

            <ConfirmDeleteDialog
                open={deleteOpen}
                title='Delete Reservation?'
                deleting={pending}
                error={deleteError}
                onClose={() => setDeleteOpen(false)}
                onConfirm={() => { void confirmDelete(); }}
            >
                Are you sure you want to delete this reservation?
            </ConfirmDeleteDialog>
        </>
    );
}

export default ScheduleReservationEditor;
