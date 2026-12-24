import {useMemo, useRef, useState} from 'react';
import {Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, Grid, MenuItem, Stack, Switch, TextField, Tooltip, Typography} from '@mui/material';
import {TableRestaurantOutlined} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';
import {z} from 'zod';

import FormDialogTitle from '@modules/app/components/FormDialogTitle';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import {dialogSlotProps} from '@constants';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';
import {useFindOrCreateGuest, useUpdateGuest} from '@/hooks/guests.hooks';
import {useCreateServiceReservation, useDeleteServiceReservation, useServiceReservations, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {ACTIVE_RESERVATION_STATUSES} from '@/services/reservation-availability';
import {instantToVenueParts, venueLocalToInstant} from '@/utils/venue-time';
import type {FloorMap, GuestProfile, ReservationStatus, ReservationTag, ServiceReservation, TableStatus} from '@/types/firestore';
import type {RestaurantEditorDraft, ScheduleTable} from '@modules/reservations/schedule/types';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import GuestContactFields from '@modules/reservations/components/GuestContactFields';
import {RESERVATION_TAG_OPTIONS} from '@modules/reservations/tagOptions';

interface ScheduleReservationEditorProps {
    reservation?: ServiceReservation;
    organizationId: string;
    venueId: string;
    userId: string;
    serviceDate: string;
    timeZone: string;
    defaultTime: string;
    initialTableId?: string;
    bookingSource?: 'schedule' | 'floor' | 'list';
    floorMap?: FloorMap | null;
    canSelectTable?: boolean;
    canDelete?: boolean;
    restoredDraft?: RestaurantEditorDraft;
    onPickTable?: (draft: RestaurantEditorDraft, startsAt: string, endsAt: string) => void;
    tables: ScheduleTable[];
    guests: GuestProfile[];
    operators: {id: string; label: string}[];
    onClose: () => void;
    onSaved?: (status: ReservationStatus) => void;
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

function localInput(instant: string, timeZone: string): string {
    const {date, time} = instantToVenueParts(instant, timeZone);

    return `${date}T${time}`;
}

type KnownInstants = {start: string | null; end: string | null};

function resolveInputInstant(input: string, timeZone: string, known: string | null): string {
    if (known && localInput(known, timeZone) === input) return new Date(known).toISOString();
    const [date, time] = input.split('T');

    return venueLocalToInstant(date, time, timeZone);
}

function validBookingTimes(date: string, start: string, end: string, timeZone: string, known: KnownInstants): boolean {
    try {
        if (!date || !start) return false;
        const [startDate] = start.split('T');

        if (startDate !== date && startDate !== shiftScheduleDate(date, 1)) return false;
        const from = resolveInputInstant(start, timeZone, known.start);

        if (!end) return Number.isFinite(Date.parse(from));
        const through = resolveInputInstant(end, timeZone, known.end);

        return Date.parse(through) > Date.parse(from);
    } catch {
        return false;
    }
}

function sameBookingInstant(input: string, timeZone: string, known: string | null, initial: string): boolean {
    try {
        const minute = (instant: string) => Math.floor(Date.parse(instant) / 60_000);

        return minute(resolveInputInstant(input, timeZone, known)) === minute(initial);
    } catch {
        return false;
    }
}

function ScheduleReservationEditor({
    reservation, organizationId, venueId, userId, serviceDate, timeZone, defaultTime, initialTableId, bookingSource = 'schedule', floorMap, canSelectTable, canDelete = false, restoredDraft, onPickTable, tables, guests, operators, onClose, onSaved,
}: ScheduleReservationEditorProps) {
    const create = useCreateServiceReservation();
    const update = useUpdateServiceReservation();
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
    const [scheduled, setScheduled] = useState<ServiceReservation | null>(null);
    const [assignmentCommitted, setAssignmentCommitted] = useState(false);
    const [reservedBy, setReservedBy] = useState(restoredDraft?.reservedBy ?? (reservation?.reservedBy || userId));
    const [firstName, setFirstName] = useState(restoredDraft?.firstName ?? initialGuest?.firstName ?? '');
    const [lastName, setLastName] = useState(restoredDraft?.lastName ?? initialGuest?.lastName ?? '');
    const [phoneNumber, setPhoneNumber] = useState(restoredDraft?.phoneNumber ?? initialGuest?.phoneNumber ?? '');
    const [email, setEmail] = useState(restoredDraft?.email ?? initialGuest?.email ?? '');
    const [date, setDate] = useState(restoredDraft?.date ?? reservation?.serviceDate ?? serviceDate);
    const [initialInstants] = useState(() => {
        if (restoredDraft) return restoredDraft.initialInstants;

        const start = reservation?.startsAt ?? venueLocalToInstant(serviceDate, defaultTime, timeZone);

        return {start, end: reservation?.endsAt ?? ''};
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
    const [errorRevision, setErrorRevision] = useState(0);
    const [initialValues] = useState(() => restoredDraft?.initialValues ?? ({
        firstName, lastName, phoneNumber, email, date, count: Number(count), status, tag, reservedBy, notes,
    }));
    const lastValidDate = useRef(date);
    const submitting = useRef(false);
    const assigned = useRef<string | null>(null);
    const previousDraft = useRef<{
        firstName: string; lastName: string; phoneNumber: string; email: string; date: string; start: string; end: string;
        count: string; status: ReservationStatus; tag: ReservationTag | null; notes: string; reservedBy: string; knownInstants: KnownInstants;
    } | null>(null);
    const scheduledQuery = useServiceReservations(floorMode && !reservation ? organizationId : null, venueId, date, date);
    const pending = create.isPending || update.isPending || findGuest.isPending || updateGuest.isPending || remove.isPending;
    const scheduledOptions = (scheduledQuery.data ?? []).filter((item) => item.organizationId === organizationId && item.venueId === venueId && item.serviceDate === date && !item.tableId &&
        (!item.bookingSource || item.bookingSource === 'schedule') && ACTIVE_RESERVATION_STATUSES.includes(item.status));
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

    function selectScheduled(next: ServiceReservation | null) {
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

        const guest = guests.find((item) => item.id === next?.guestId);

        setFirstName(guest?.firstName ?? '');
        setLastName(guest?.lastName ?? '');
        setPhoneNumber(guest?.phoneNumber ?? '');
        setEmail(guest?.email ?? '');

        if (next) {
            setDate(next.serviceDate);
            lastValidDate.current = next.serviceDate;
            setStart(localInput(next.startsAt, timeZone));
            setEnd(next.endsAt ? localInput(next.endsAt, timeZone) : '');
            setKnownInstants({start: next.startsAt, end: next.endsAt ?? null});
            setCount(String(next.guestsCount));
            setStatus(next.status === 'waiting' ? 'confirmed' : next.status);
            setTag(next.tag ?? null);
            setNotes(next.notes ?? '');
            setReservedBy(next.reservedBy || userId);
        }
    }

    function scheduledLabel(item: ServiceReservation): string {
        const guest = guests.find((entry) => entry.id === item.guestId);
        const name = guest ? `${guest.firstName} ${guest.lastName}`.trim() : 'Guest';

        return `${name} - ${instantToVenueParts(item.startsAt, timeZone).time} - ${item.guestsCount} guests`;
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

            if (status !== 'completed' && tableId && (!table || guestsCount > table.capacity)) throw new Error('The selected table cannot accommodate this party.');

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

                await update.mutateAsync({reservationId: existing.id, data: {...data, tag},
                    ...(assigning ? {assignScheduled: {organizationId, venueId}} : {})});

                if (assigning) {
                    assigned.current = existing.id;
                    setAssignmentCommitted(true);
                }
                const original = guests.find((guest) => guest.id === selectedGuest);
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
            setErrorRevision((revision) => revision + 1);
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
        const startDate = start.slice(0, 10) || date || lastValidDate.current;

        setStart(`${startDate}T${time}`);

        if (!time) {
            setEnd('');
            setKnownInstants({start: null, end: null});

            return;
        }

        try {
            const instant = venueLocalToInstant(startDate, time, timeZone);

            if (!end) {
                setKnownInstants({start: instant, end: null});

                return;
            }
            const endInstant = new Date(Date.parse(instant) + 60 * 60_000).toISOString();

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

    const tagField = <TextField select size='small' label='Tag' value={tag ?? ''}
        onChange={(event) => setTag((event.target.value as ReservationTag) || null)} fullWidth>
        <MenuItem value=''>No tag</MenuItem>
        {RESERVATION_TAG_OPTIONS.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
    </TextField>;

    async function confirmDelete() {
        if (!reservation || !canDelete || pending) return;
        setDeleteError('');

        try {
            await remove.mutateAsync(reservation.id);
            setDeleteOpen(false);
            onClose();
        } catch (cause) {
            setDeleteError(cause instanceof Error ? cause.message : 'Unable to delete reservation.');
        }
    }

    return (
        <>
        <Dialog open onClose={pending ? undefined : onClose} fullWidth maxWidth='xs' slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}>
            <Stack component='form' onSubmit={handleSubmit} noValidate sx={{minHeight: 0}}>
                <FormDialogTitle title={reservation ? 'Edit Reservation' : addToWaitList ? 'Add to Wait List' : 'New Reservation'} onClose={onClose} closeDisabled={pending}
                    detail={addToWaitList ? (
                        <Typography variant='body2' sx={{mt: 0.25, color: '#7C5CFC', fontWeight: 600}}>Wait List — No table assigned</Typography>
                    ) : tableLabel ? (
                        <Typography variant='body2' sx={{mt: 0.25}}>
                            <Typography component='span' variant='body2' color='text.secondary'>Table{' — '}</Typography>
                            <Typography component='span' variant='body2' sx={{color: '#7C5CFC', fontWeight: 600}}>{tableLabel}</Typography>
                        </Typography>
                    ) : undefined} />
                <DialogContent sx={{px: 1.5, py: 1}}>
                    <Stack spacing={1.5} sx={{pt: 1}}>
                        {error && <ErrorBanner message={error} onClose={() => setError('')} resetKey={errorRevision} />}
                        {floorMode && !reservation && (
                            <Stack spacing={1}>
                                <FormControlLabel labelPlacement='start' sx={{justifyContent: 'space-between', ml: 0, mr: 0}}
                                    control={<Switch size='small' checked={useScheduled} disabled={pending || assignmentCommitted}
                                        onChange={(event) => {
                                            setUseScheduled(event.target.checked);

                                            if (!event.target.checked) selectScheduled(null);
                                        }} />}
                                    label='Add scheduled reservation' />
                                {useScheduled && <Autocomplete<ServiceReservation> size='small' value={scheduled}
                                    options={scheduled && !scheduledOptions.some((item) => item.id === scheduled.id) ? [...scheduledOptions, scheduled] : scheduledOptions}
                                    isOptionEqualToValue={(option, value) => option.id === value.id} getOptionLabel={scheduledLabel}
                                    loading={scheduledQuery.isLoading} disabled={pending || assignmentCommitted} onChange={(_, value) => selectScheduled(value)}
                                    renderInput={(params) => <TextField {...params} required label='Guest name' placeholder='Search scheduled reservations'
                                        error={scheduledQuery.isError} helperText={scheduledQuery.isError ? 'Unable to load scheduled reservations.' : undefined} />} />}
                            </Stack>
                        )}
                        <GuestContactFields hideNames={useScheduled}
                            firstName={{value: firstName, onChange: (event) => setFirstName(event.target.value), disabled: pending}}
                            lastName={{value: lastName, onChange: (event) => setLastName(event.target.value), disabled: pending}}
                            phoneNumber={{value: phoneNumber, onChange: (event) => setPhoneNumber(event.target.value), disabled: pending}}
                            email={{value: email, onChange: (event) => setEmail(event.target.value), disabled: pending}}
                        />
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <DatePicker label='Work date' value={date ? dayjs(date) : null} format='DD/MM/YYYY' closeOnSelect
                                    slotProps={compactPickerSlotProps({disabled: pending, error: false, shrinkLabel: true})}
                                    onChange={(value) => changeServiceDate(value?.isValid() ? value.format('YYYY-MM-DD') : '')} />
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <TextField label='Guests' size='small' type='number' value={count} onChange={(event) => setCount(event.target.value)} slotProps={{htmlInput: {min: 1}}} fullWidth />
                            </Grid>
                        </Grid>
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <FormTimePicker label='Starts' value={start.slice(11)} closeOnAccept
                                    onChange={changeStartTime}
                                    options={{disabled: pending, error: false, shrinkLabel: true}} />
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <FormTimePicker label='Ends' value={end.slice(11)} onChange={changeEndTime} closeOnAccept
                                    options={{disabled: pending, error: false, shrinkLabel: true}} />
                            </Grid>
                        </Grid>
                        {floorMode && tagField}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 12, sm: 6}}>
                                {scheduleMode || listMode ? tagField : <TextField select size='small' label='Status' value={tableStatusForReservation(status)}
                                    onChange={(event) => changeTableStatus(event.target.value as TableStatus)} fullWidth>
                                    <MenuItem value='free' disabled={!canRelease}>Free</MenuItem>
                                    <MenuItem value='reserved'>Reserved</MenuItem>
                                    <MenuItem value='occupied' disabled={!tableId}>Occupied</MenuItem>
                                </TextField>}
                            </Grid>
                            <Grid size={{xs: 12, sm: 6}}>
                                <TextField label='Reserved by' size='small' select value={reservedBy} onChange={(event) => setReservedBy(event.target.value)} fullWidth>
                                    {!operators.some((operator) => operator.id === reservedBy) && <MenuItem value={reservedBy}>{reservedBy === userId ? 'Me' : 'Current assignee'}</MenuItem>}
                                    {operators.map((operator) => <MenuItem key={operator.id} value={operator.id}>{operator.label}</MenuItem>)}
                                </TextField>
                            </Grid>
                        </Grid>
                        <TextField label='Notes' size='small' value={notes} onChange={(event) => setNotes(event.target.value)} multiline rows={2} fullWidth />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{px: 1.5, pb: 2, pt: 1.5, borderTop: '1px solid', borderColor: 'rgba(255, 255, 255, 0.22)'}}>
                    {bookingSource === 'schedule' && reservation && canSelectTable && onPickTable && (
                        <Tooltip title='Assign reservation to a table' arrow placement='top-end'>
                            <span style={{marginRight: 'auto'}}>
                                <Button variant='outlined' aria-label='Assign table' disabled={pending || !floorMap || !timesValid || !Number.isInteger(guestsCount) || guestsCount < 1}
                                    onClick={openTableMap} size='small'
                                    sx={{mr: 'auto', minWidth: 44, px: 1, py: 0.5, textTransform: 'none', fontWeight: 600,
                                        borderColor: 'rgba(255,255,255,0.5)', color: 'text.secondary', '&:hover': {borderColor: 'primary.main', color: 'primary.main'}}}>
                                    <TableRestaurantOutlined sx={{fontSize: 22}} />
                                </Button>
                            </span>
                        </Tooltip>
                    )}
                    <Box sx={{display: 'flex', gap: 1, flex: {xs: '1 1 auto', sm: '0 0 auto'}}}>
                        {reservation && canDelete && <Button type='button' onClick={() => { setDeleteError(''); setDeleteOpen(true); }}
                            variant='outlined' color='error' disabled={pending} size='small' fullWidth>Delete</Button>}
                        <Button onClick={onClose} variant='outlined' disabled={pending} size='small' fullWidth>Cancel</Button>
                        <Button type='submit' variant='contained' disabled={!canSubmit} size='small' fullWidth>{pending ? 'Saving...' : reservation ? 'Save' : 'Create'}</Button>
                    </Box>
                </DialogActions>
            </Stack>
        </Dialog>
        <Dialog open={deleteOpen} onClose={pending ? undefined : () => setDeleteOpen(false)} maxWidth='xs' fullWidth slotProps={dialogSlotProps}>
            <DialogTitle>Delete Reservation?</DialogTitle>
            <Divider />
            <DialogContent>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>Are you sure you want to delete this reservation?</Typography>
                {deleteError && <ErrorBanner message={deleteError} onClose={() => setDeleteError('')} />}
            </DialogContent>
            <DialogActions sx={{px: 3, pb: 2}}>
                <Button onClick={() => setDeleteOpen(false)} variant='outlined' size='small' disabled={pending}>Cancel</Button>
                <Button onClick={() => { void confirmDelete(); }} variant='outlined' color='error' size='small' disabled={pending}>
                    {remove.isPending ? 'Deleting...' : 'Delete'}
                </Button>
            </DialogActions>
        </Dialog>
        </>
    );
}

export default ScheduleReservationEditor;
