import {useEffect, useMemo, useRef, useState} from 'react';
import type {SubmitEvent} from 'react';
import {Grid, MenuItem} from '@mui/material';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import EventSeatOutlined from '@mui/icons-material/EventSeatOutlined';
import FlagOutlined from '@mui/icons-material/FlagOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import NotesOutlined from '@mui/icons-material/NotesOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import {z} from 'zod';

import AppBanner from '@modules/app/components/AppBanner';
import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDatePicker from '@modules/app/components/FormDatePicker';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import LaterFields from '@modules/app/components/LaterFields';
import {useFindOrCreateGuest, useUpdateGuest} from '@/hooks/guests.hooks';
import {useCreateServiceReservation, useDeleteServiceReservation, useUpdateReservation, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {SLOW_SAVE_NOTICE, useLeavableSave} from '@/hooks/useLeavableSave';
import {useReservationAccess} from '@/hooks/useReservationAccess';
import {rememberSeen} from '@/hooks/useSeenRecord';
import {ACTIVE_RESERVATION_STATUSES, getFreeUntil, getNextFreeTime, type TimeSpan} from '@/services/reservation-availability';
import {DEFAULT_STAY_MS, isGuestPresent} from '@/utils/operations';
import type {Event, GuestProfile, ReservationStatus, ReservationTag, ScheduleReservation, ServiceReservation, TableStatus, Venue} from '@/types/firestore';
import type {ScheduleTable} from '@modules/reservations/schedule/types';
import {
    describeClosingTime, fitStayAtTable, getClosingTime, localInput, resolveInputInstant, sameBookingInstant, toEndInput, toStartInput, validBookingTimes,
} from '@modules/reservations/schedule/utils/bookingTimes';
import type {KnownInstants} from '@modules/reservations/schedule/utils/bookingTimes';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import GuestContactFields from '@modules/reservations/components/GuestContactFields';
import ReservationDialogDetail from '@modules/reservations/components/ReservationDialogDetail';
import ReservationTagField from '@modules/reservations/components/ReservationTagField';
import ScheduledReservationField from '@modules/reservations/components/ScheduledReservationField';
import {useSeatableReservations} from '@modules/reservations/hooks/useSeatableReservations';
import {explainColleagueChange} from '@modules/reservations/utils/colleagueChanges';
import {toScheduledReservationOption} from '@modules/reservations/utils/scheduledReservationOption';
import {toShownError} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {ChangedMeanwhileError, FirestoreServiceError, InvalidInputError} from '@/services/errors';
import {NOT_SAVED_NOTICE, useUnconfirmedReservation} from '@/hooks/useUnconfirmedReservation';

interface ScheduleReservationEditorProps {
    reservation?: ServiceReservation;
    organizationId: string;
    venueId: string;
    userId: string;
    serviceDate: string;
    timeZone: string;
    defaultTime: string;
    /** Opening hours of the venue: nobody is booked past closing time. */
    serviceHours: Venue['serviceHours'];
    initialTableId?: string;
    bookingSource?: 'schedule' | 'floor' | 'list';
    canDelete?: boolean;
    /** Something to know about the table before booking it. */
    hint?: string;
    /** When the table is already taken; a new booking goes in between. */
    takenTimes?: TimeSpan[];
    /** Event on this floor whose guests can be given the table too, on the work date it belongs to. */
    seatableEvent?: Event | null;
    seatableEventDate?: string;
    tables: ScheduleTable[];
    /** Who the edited booking is for. */
    guests?: GuestProfile[];
    operators: {id: string; label: string}[];
    onClose: () => void;
    onSaved?: (status: ReservationStatus) => void;
    /** Tells when the reservation is being changed or deleted, and when that failed. Live data can show the change before the save is done. */
    onSavingChange?: (isSaving: boolean) => void;
    onDeleted?: () => void;
}

const NOT_TAKEN: TimeSpan[] = [];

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
    reservation, organizationId, venueId, userId, serviceDate, timeZone, serviceHours, defaultTime, initialTableId, bookingSource = 'schedule', canDelete = false, hint, takenTimes = NOT_TAKEN, seatableEvent, seatableEventDate, tables, guests, operators, onClose, onSaved, onSavingChange, onDeleted,
}: ScheduleReservationEditorProps) {
    const create = useCreateServiceReservation();
    const update = useUpdateServiceReservation();
    const updateEventBooking = useUpdateReservation();
    const {canUpdate} = useReservationAccess();
    const remove = useDeleteServiceReservation();
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteError, setDeleteError] = useState<ShownError | null>(null);
    const findGuest = useFindOrCreateGuest();
    const updateGuest = useUpdateGuest();
    const floorMode = Boolean(initialTableId);
    const scheduleMode = bookingSource === 'schedule' && !floorMode && !reservation;
    const listMode = bookingSource === 'list' && !floorMode;
    const addToWaitList = !reservation && (scheduleMode || listMode);
    const initialGuest = guests?.find((guest) => guest.id === reservation?.guestId);
    const [useScheduled, setUseScheduled] = useState(false);
    const [scheduled, setScheduled] = useState<ScheduleReservation | null>(null);
    const [assignmentCommitted, setAssignmentCommitted] = useState(false);
    const [reservedBy, setReservedBy] = useState(reservation?.reservedBy || userId);
    const [firstName, setFirstName] = useState(initialGuest?.firstName ?? '');
    const [lastName, setLastName] = useState(initialGuest?.lastName ?? '');
    const [phoneNumber, setPhoneNumber] = useState(initialGuest?.phoneNumber ?? '');
    const [email, setEmail] = useState(initialGuest?.email ?? '');
    const [date, setDate] = useState(reservation?.serviceDate ?? serviceDate);
    const [initialInstants] = useState(() => {
        if (reservation) return {start: reservation.startsAt, end: reservation.endsAt ?? ''};

        const suggested = Date.parse(resolveInputInstant(toStartInput(serviceDate, defaultTime, closingOn(serviceDate)), timeZone, null));
        // The suggested time is rounded down, so the gap it falls in can already be over.
        const start = getNextFreeTime(takenTimes, getFreeUntil(takenTimes, suggested) <= Date.now() ? Date.now() : suggested);

        return {start: new Date(start).toISOString(), end: endOfStay(serviceDate, start, DEFAULT_STAY_MS)};
    });
    const [start, setStart] = useState(() => localInput(initialInstants.start, timeZone));
    const [end, setEnd] = useState(() => initialInstants.end ? localInput(initialInstants.end, timeZone) : '');
    const [knownInstants, setKnownInstants] = useState<KnownInstants>(initialInstants);
    const tableId = reservation?.tableId ?? initialTableId ?? '';
    const [count, setCount] = useState(String(reservation?.guestsCount ?? 2));
    const [status, setStatus] = useState<ReservationStatus>(reservation?.status ?? (floorMode ? 'pending' : 'waiting'));
    const [tag, setTag] = useState<ReservationTag | null>(reservation?.tag ?? null);
    const [notes, setNotes] = useState(reservation?.notes ?? '');
    const [error, setError] = useState<ShownError | null>(null);
    const [initialValues] = useState({firstName, lastName, phoneNumber, email, date, count: Number(count), status, tag, reservedBy, notes});
    const lastValidDate = useRef(date);
    /** Length of the booking, kept when only the start moves; `null` while it has no end. */
    const stayMs = useRef<number | null>(DEFAULT_STAY_MS);
    /** The shown end was set here and can be cut short, so it does not tell how long the guests want to stay. */
    const isSuggestedEnd = useRef(!reservation);

    useEffect(() => {
        if (!start.slice(11) || isSuggestedEnd.current) return;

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
    /** What the fields were filled from. Compared with a later version, fields nobody touched would look changed and undo what a colleague saved. */
    const seenBooking = useRef<ScheduleReservation | undefined>(reservation);
    const seenGuest = useRef<GuestProfile | undefined>(initialGuest);
    const canSeatScheduled = floorMode && !reservation && canUpdate;
    const eventOfDay = seatableEvent && seatableEventDate === date ? seatableEvent : null;
    const scheduledQuery = useSeatableReservations({
        enabled: canSeatScheduled, choosing: useScheduled, organizationId, venueId, timeZone, serviceDate: date || null, eventId: eventOfDay?.id ?? null, event: eventOfDay,
        chosenId: scheduled?.id,
    });
    const pending = create.isPending || update.isPending || updateEventBooking.isPending || findGuest.isPending || updateGuest.isPending || remove.isPending;
    const {canLeave, hasLeft} = useLeavableSave(pending && !remove.isPending);
    const {reservations: scheduledOptions, guestOf} = scheduledQuery;
    /** Set while a guest of the event is seated here. They stay a guest of the event, which has no end per booking. */
    const eventBooking = scheduled && scheduled.bookingType !== 'service' ? scheduled : null;
    // Offered only with somebody to seat. It stays while in use, and when the bookings could not be read.
    const offerScheduled = canSeatScheduled && (scheduledOptions.length > 0 || useScheduled || scheduledQuery.isError);
    const tableLabel = tables.find((table) => table.id === tableId)?.label;
    const timesValid = useMemo(() => validBookingTimes(date, start, end, timeZone, knownInstants), [date, start, end, timeZone, knownInstants]);
    const timesChanged = useMemo(() => !sameBookingInstant(start, timeZone, knownInstants.start, initialInstants.start) ||
        (end || initialInstants.end ? !sameBookingInstant(end, timeZone, knownInstants.end, initialInstants.end) : false),
    [start, end, timeZone, knownInstants, initialInstants]);
    // An event has its own hours. A booking from before the hours changed can be saved as long as its times stay.
    const closes = useMemo(() => eventBooking ? null : getClosingTime({timeZone, serviceHours}, date), [eventBooking, timeZone, serviceHours, date]);
    const closingProblem = !closes || (reservation && !timesChanged) ? null
        : start.slice(11) && start >= closes.local ? 'start' : end > closes.local ? 'end' : null;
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
        date !== initialValues.date || guestsCount !== initialValues.count || status !== initialValues.status || tag !== initialValues.tag ||
        reservedBy !== initialValues.reservedBy || notes !== initialValues.notes || timesChanged,
    [reservation, firstName, lastName, phoneNumber, email, date, guestsCount, status, tag, reservedBy, notes, initialValues, timesChanged]);
    const canRelease = Boolean(reservation || (useScheduled && scheduled));
    const canSubmit = guestValid && timesValid && !closingProblem && Number.isInteger(guestsCount) && guestsCount > 0 && Boolean(userId) &&
        (status !== 'completed' || canRelease) && hasChanges && !pending;

    function closingOn(day: string) {
        return getClosingTime({timeZone, serviceHours}, day);
    }

    /** Guests can stay until the next ones need the table or the venue closes. */
    function endOfStay(day: string, startsAt: number, length: number): string {
        return new Date(Math.min(startsAt + length, getFreeUntil(takenTimes, startsAt), closingOn(day)?.at ?? Infinity)).toISOString();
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

    function selectScheduled(next: ScheduleReservation | null) {
        if (next && !scheduled) {
            previousDraft.current = {firstName, lastName, phoneNumber, email, date, start, end, count, status, tag, notes, reservedBy, knownInstants};
        }
        setScheduled(next);
        seenBooking.current = next ?? undefined;
        seenGuest.current = next ? guestOf(next) : undefined;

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

        const guest = seenGuest.current;

        isSuggestedEnd.current = false;

        setFirstName(guest?.firstName ?? '');
        setLastName(guest?.lastName ?? '');
        setPhoneNumber(guest?.phoneNumber ?? '');
        setEmail(guest?.email ?? '');

        if (next) {
            const isService = next.bookingType === 'service';
            // Guests who sit down after their time stay from now on.
            const times = isService ? {startsAt: next.startsAt, endsAt: next.endsAt, ...fitStayAtTable(next, takenTimes, Date.now(), closingOn(next.serviceDate))?.changes} : null;
            // Guests of an event after midnight belong to the work date before, like the event itself.
            const bookedDate = isService ? next.serviceDate : next.date.slice(0, 10);
            const day = !isService && date && bookedDate === shiftScheduleDate(date, 1) ? date : bookedDate;

            setDate(day);
            lastValidDate.current = day;
            setStart(times?.startsAt ? localInput(times.startsAt, timeZone) : `${bookedDate}T${next.bookingType === 'service' ? '' : next.time}`);
            setEnd(times?.endsAt ? localInput(times.endsAt, timeZone) : '');
            setKnownInstants({start: times?.startsAt ?? null, end: times?.endsAt ?? null});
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

    /** Throws what is wrong as a message for the form. */
    async function saveReservation() {
        if (!date || !start || !userId) throw new InvalidInputError('Date, arrival time and signed-in user are required.');
        const guestsCount = Number(count);

        if (!Number.isInteger(guestsCount) || guestsCount < 1) throw new InvalidInputError('Enter a valid guest count.');
        const table = tables.find((item) => item.id === tableId);

        if (status !== 'completed' && tableId && (!table || (!eventBooking && guestsCount > table.capacity))) throw new InvalidInputError('The selected table cannot accommodate this party.');

        if (status === 'checked_in' && !tableId) throw new InvalidInputError('Assign a table before checking in.');
        const [startDate] = start.split('T');
        const startsAt = resolveInputInstant(start, timeZone, knownInstants.start);
        const endsAt = end ? resolveInputInstant(end, timeZone, knownInstants.end) : null;

        if (endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) throw new InvalidInputError('End time must be after start time.');

        if (startDate !== date && startDate !== shiftScheduleDate(date, 1)) {
            throw new InvalidInputError('The booking must start on the service date or the following day.');
        }
        const booked = reservation ?? (useScheduled ? scheduled : null);
        // Free: guests who never sat down still need a table, so they go back to the waiting list.
        const isStillWaiting = status === 'completed' && booked && ACTIVE_RESERVATION_STATUSES.includes(booked.status) && !isGuestPresent(booked);
        const data = {serviceDate: date, startsAt, endsAt, tableId: status === 'completed' ? null : tableId || null, guestsCount,
            status: isStillWaiting ? 'waiting' as const : status, notes, reservedBy};

        if (useScheduled && !scheduledSelectionValid) {
            throw new InvalidInputError('Select an available scheduled reservation.');
        }
        const guestName = {firstName: firstName.trim(), lastName: lastName.trim()};
        const contact = {...guestName, phoneNumber: phoneNumber.trim(), email: email.trim()};

        if (!useScheduled && (!contact.firstName || !contact.lastName)) throw new InvalidInputError('Enter the guest’s first and last name.');

        if (contact.email && !z.email().safeParse(contact.email).success) throw new InvalidInputError('Enter a valid email address.');
        let selectedGuest = booked?.guestId;

        if (!selectedGuest) {
            selectedGuest = await findGuest.mutateAsync({organizationId, ...contact});

            if (hasLeft.current) return;
        }

        if (booked) {
            const assigning = useScheduled && !reservation && assigned.current !== booked.id;
            const seen = seenBooking.current;

            if (eventBooking) {
                await updateEventBooking.mutateAsync({
                    reservationId: eventBooking.id,
                    data: {tableId: data.tableId, status: data.status, guestsCount, notes, reservedBy, date: startDate, time: start.slice(11), ...(tag ? {tag} : {})},
                    ...(assigning ? {assignScheduled: {organizationId, venueId, eventId: eventBooking.eventId}} : {}), seen,
                });
            } else {
                await whileSaving(() => update.mutateAsync({reservationId: booked.id, data: {...data, tag, ...(useScheduled ? {} : {guestName})},
                    ...(assigning ? {assignScheduled: {organizationId, venueId}} : {}), seen}));
            }

            if (assigning) {
                assigned.current = booked.id;
                setAssignmentCommitted(true);
            }
            const fields = useScheduled ? ['phoneNumber', 'email'] as const : ['firstName', 'lastName', 'phoneNumber', 'email'] as const;
            const changed = fields.filter((field) => contact[field] !== (seenGuest.current?.[field] ?? ''));

            if (changed.length) {
                try {
                    await updateGuest.mutateAsync({guestId: selectedGuest, editedBookingId: booked.id,
                        data: Object.fromEntries(changed.map((field) => [field, contact[field]])), seen: seenGuest.current});
                } catch (cause) {
                    if (cause instanceof ChangedMeanwhileError) throw cause;

                    throw new FirestoreServiceError('guest/not-saved', 'The booking was saved and the guest was not.');
                }
            }
        } else {
            await create.mutateAsync({
                ...data, ...(tag ? {tag} : {}), organizationId, venueId, guestId: selectedGuest, guestName, createdBy: userId,
                bookingSource: floorMode ? 'floor' : bookingSource,
            });
        }

        finish();
    }

    function finish() {
        if (hasLeft.current) return;

        if (onSaved) onSaved(status);
        else onClose();
    }

    const unconfirmed = useUnconfirmedReservation({onFound: finish, onMissing: () => setError(NOT_SAVED_NOTICE)});

    async function whileSaving(write: () => Promise<unknown>) {
        onSavingChange?.(true);

        try {
            await write();
        } catch (cause) {
            onSavingChange?.(false);

            throw cause;
        }
    }

    async function handleSubmit(event: SubmitEvent) {
        event.preventDefault();

        if (submitting.current || !canSubmit) return;
        submitting.current = true;
        setError(null);

        try {
            await saveReservation();
        } catch (cause) {
            unconfirmed.remember(cause);
            rememberSeen(cause, seenBooking, seenGuest);
            setError(toShownError(explainColleagueChange(cause, {
                timeZone,
                table: (id) => tables.find((table) => table.id === id)?.label,
                person: (id) => operators.find((person) => person.id === id)?.label,
            }), reservation ? 'change-reservation' : useScheduled ? 'assign-table' : 'create-reservation'));
        } finally {
            submitting.current = false;
        }
    }

    function changeServiceDate(next: string) {
        if (next && lastValidDate.current) {
            const days = Math.round((Date.parse(next) - Date.parse(lastValidDate.current)) / 86_400_000);

            if (Number.isFinite(days)) {
                const moved = (value: string) => value && `${shiftScheduleDate(value.slice(0, 10), days)}${value.slice(10)}`;
                const closing = eventBooking ? undefined : closingOn(next)?.local;

                setStart(moved(start));
                // The other day can close earlier.
                setEnd(closing && moved(start) < closing && moved(end) > closing ? closing : moved(end));

                if (days) setKnownInstants({start: null, end: null});
            }
        }

        if (next) lastValidDate.current = next;
        setDate(next);
    }

    function changeStartTime(time: string) {
        const day = date || lastValidDate.current;
        const nextStart = closes ? toStartInput(day, time, closes) : `${start.slice(0, 10) || day}T${time}`;

        isSuggestedEnd.current = false;
        setStart(nextStart);

        if (!time) {
            setEnd('');
            setKnownInstants({start: null, end: null});

            return;
        }

        try {
            const instant = resolveInputInstant(nextStart, timeZone, null);

            if (stayMs.current === null) {
                setKnownInstants({start: instant, end: null});

                return;
            }
            const endInstant = endOfStay(day, Date.parse(instant), stayMs.current);

            isSuggestedEnd.current = true;

            setEnd(localInput(endInstant, timeZone));
            setKnownInstants({start: instant, end: endInstant});
        } catch {
            setEnd('');
            setKnownInstants({start: null, end: null});
        }
    }

    function changeEndTime(time: string) {
        isSuggestedEnd.current = false;
        setKnownInstants((known) => ({...known, end: null}));

        if (!time || !start) {
            setEnd('');

            return;
        }

        const next = toEndInput(start, time);

        // Choosing the closing hour keeps the minutes that were there before, which can be after closing.
        setEnd(closes && next > closes.local && next.slice(0, 13) === closes.local.slice(0, 13) ? closes.local : next);
    }

    async function confirmDelete() {
        if (!reservation || !canDelete || pending) return;
        setDeleteError(null);

        try {
            await whileSaving(() => remove.mutateAsync(reservation.id));
            setDeleteOpen(false);
            onClose();
            onDeleted?.();
        } catch (cause) {
            setDeleteError(toShownError(cause, 'delete-reservation'));
        }
    }

    const handleClose = () => {
        if (pending && !canLeave) return;
        hasLeft.current = canLeave;
        onClose();
    };

    const tagField = (
        <ReservationTagField value={tag ?? ''} disabled={pending}
            onChange={(event) => setTag((event.target.value as ReservationTag) || null)} />
    );
    const pickerOptions = {disabled: pending, error: false};
    const timeOptions = (field: 'start' | 'end') => ({
        ...pickerOptions, ...(closes && closingProblem === field && {error: true, helperText: describeClosingTime(closes)}),
    });

    return (
        <>
            <FormDialog
                open
                title={reservation ? 'Edit Reservation' : addToWaitList ? 'Add to Wait List' : 'New Reservation'}
                description={<ReservationDialogDetail waitList={addToWaitList} tableLabel={tableLabel} />}
                avatar={<GradientAvatar><EventSeatOutlined /></GradientAvatar>}
                busy={pending}
                closeDisabled={pending && !canLeave}
                notice={canLeave ? SLOW_SAVE_NOTICE : undefined}
                error={error}
                errorAction={unconfirmed.action}
                onErrorClose={() => setError(null)}
                onClose={handleClose}
                onSubmit={(event) => { void handleSubmit(event); }}
                actions={(
                    <EntityFormActions
                        editing={Boolean(reservation)}
                        submitting={pending}
                        saveDisabled={!canSubmit}
                        canLeave={canLeave}
                        onClose={handleClose}
                        onDelete={canDelete ? () => { setDeleteError(null); setDeleteOpen(true); } : undefined}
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

                <GuestContactFields hideNames={useScheduled}
                    firstName={{value: firstName, onChange: (event) => setFirstName(event.target.value), disabled: pending}}
                    lastName={{value: lastName, onChange: (event) => setLastName(event.target.value), disabled: pending}}
                    phoneNumber={{value: phoneNumber, onChange: (event) => setPhoneNumber(event.target.value), disabled: pending}}
                    email={{value: email, onChange: (event) => setEmail(event.target.value), disabled: pending}}
                />

                <LaterFields rows={floorMode ? 4 : 3}>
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
                                isUnavailable={closes ? (time) => toStartInput(date, time, closes) >= closes.local : undefined}
                                options={timeOptions('start')} />
                        </Grid>
                        {!eventBooking && (
                            <Grid size={{xs: 6}}>
                                <FormTimePicker label='Ends' Icon={ScheduleOutlined} value={end.slice(11)} onChange={changeEndTime} closeOnAccept
                                    isUnavailable={closes && start.slice(11) ? (time) => toEndInput(start, time) > closes.local : undefined}
                                    options={{...timeOptions('end'), required: false}} />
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
                </LaterFields>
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
