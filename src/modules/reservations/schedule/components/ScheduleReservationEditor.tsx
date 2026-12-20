import {useState} from 'react';
import {Alert, Button, Dialog, DialogActions, DialogContent, MenuItem, Stack, TextField, Typography} from '@mui/material';
import {z} from 'zod';

import FormDialogTitle from '@modules/app/components/FormDialogTitle';
import {useFindOrCreateGuest} from '@/hooks/guests.hooks';
import {useCreateServiceReservation, useUpdateServiceReservation} from '@/hooks/reservations.hooks';
import {instantToVenueParts, venueLocalToInstant} from '@/utils/venue-time';
import type {GuestProfile, ReservationStatus, ServiceReservation} from '@/types/firestore';
import type {ScheduleTable} from '@modules/reservations/schedule/types';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import GuestContactFields from '@modules/reservations/components/GuestContactFields';

interface ScheduleReservationEditorProps {
    reservation?: ServiceReservation;
    organizationId: string;
    venueId: string;
    userId: string;
    serviceDate: string;
    timeZone: string;
    defaultTime: string;
    initialTableId?: string;
    notice?: string;
    tables: ScheduleTable[];
    guests: GuestProfile[];
    operators: {id: string; label: string}[];
    onClose: () => void;
}

function localInput(instant: string, timeZone: string): string {
    const {date, time} = instantToVenueParts(instant, timeZone);

    return `${date}T${time}`;
}

function ScheduleReservationEditor({
    reservation, organizationId, venueId, userId, serviceDate, timeZone, defaultTime, initialTableId, notice, tables, guests, operators, onClose,
}: ScheduleReservationEditorProps) {
    const create = useCreateServiceReservation();
    const update = useUpdateServiceReservation();
    const findGuest = useFindOrCreateGuest();
    const [guestId, setGuestId] = useState(reservation?.guestId ?? '');
    const [reservedBy, setReservedBy] = useState(reservation?.reservedBy || userId);
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [email, setEmail] = useState('');
    const [date, setDate] = useState(reservation?.serviceDate ?? serviceDate);
    const [start, setStart] = useState(() => localInput(
        reservation?.startsAt ?? venueLocalToInstant(serviceDate, defaultTime, timeZone), timeZone
    ));
    const [end, setEnd] = useState(() => localInput(
        reservation?.endsAt ?? new Date(new Date(venueLocalToInstant(serviceDate, defaultTime, timeZone)).getTime() + 90 * 60_000).toISOString(),
        timeZone
    ));
    const [tableId, setTableId] = useState(reservation?.tableId ?? initialTableId ?? '');
    const [count, setCount] = useState(String(reservation?.guestsCount ?? 2));
    const [status, setStatus] = useState<ReservationStatus>(reservation?.status ?? 'confirmed');
    const [notes, setNotes] = useState(reservation?.notes ?? '');
    const [error, setError] = useState('');
    const pending = create.isPending || update.isPending || findGuest.isPending;

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
        setError('');

        try {
            if (!date || !start || !end || !userId) throw new Error('Date, time and signed-in user are required.');
            const guestsCount = Number(count);

            if (!Number.isInteger(guestsCount) || guestsCount < 1) throw new Error('Enter a valid guest count.');
            const table = tables.find((item) => item.id === tableId);

            if (tableId && (!table || guestsCount > table.capacity)) throw new Error('The selected table cannot accommodate this party.');

            if (status === 'checked_in' && !tableId) throw new Error('Assign a table before checking in.');
            const [startDate, startTime] = start.split('T');
            const [endDate, endTime] = end.split('T');
            const startsAt = venueLocalToInstant(startDate, startTime, timeZone);
            const endsAt = venueLocalToInstant(endDate, endTime, timeZone);

            if (new Date(endsAt) <= new Date(startsAt)) throw new Error('End time must be after start time.');

            if (startDate !== date && startDate !== shiftScheduleDate(date, 1)) {
                throw new Error('The booking must start on the service date or the following day.');
            }
            const data = {serviceDate: date, startsAt, endsAt, tableId: tableId || null, guestsCount, status, notes, reservedBy};

            if (reservation) {
                await update.mutateAsync({reservationId: reservation.id, data});
            } else {
                let selectedGuest = guestId;

                if (guestId === 'new') {
                    if (!firstName.trim() || !lastName.trim()) throw new Error('Enter the guest’s first and last name.');

                    if (email.trim() && !z.email().safeParse(email.trim()).success) throw new Error('Enter a valid email address.');
                    selectedGuest = await findGuest.mutateAsync({
                        organizationId, firstName: firstName.trim(), lastName: lastName.trim(),
                        phoneNumber: phoneNumber.trim(), email: email.trim(),
                    });
                }

                if (!selectedGuest) throw new Error('Select or add a guest.');
                await create.mutateAsync({
                    ...data, organizationId, venueId, guestId: selectedGuest, createdBy: userId,
                });
            }
            onClose();
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : 'Unable to save reservation.');
        }
    }

    function changeServiceDate(next: string) {
        if (next && date) {
            const days = Math.round((Date.parse(next) - Date.parse(date)) / 86_400_000);

            if (Number.isFinite(days)) {
                setStart((value) => value ? `${shiftScheduleDate(value.slice(0, 10), days)}${value.slice(10)}` : value);
                setEnd((value) => value ? `${shiftScheduleDate(value.slice(0, 10), days)}${value.slice(10)}` : value);
            }
        }
        setDate(next);
    }

    return (
        <Dialog open onClose={pending ? undefined : onClose} fullWidth maxWidth='sm'>
            <Stack component='form' onSubmit={handleSubmit}>
                <FormDialogTitle title={reservation ? 'Edit reservation' : 'New reservation'} onClose={onClose} closeDisabled={pending} />
                <DialogContent>
                    <Stack spacing={2} sx={{pt: 1}}>
                        {notice && <Alert severity='warning'>{notice}</Alert>}
                        {error && <Alert severity='error'>{error}</Alert>}
                        <TextField select label='Guest' value={guestId} disabled={Boolean(reservation) || pending} onChange={(event) => setGuestId(event.target.value)} fullWidth>
                            <MenuItem value=''>Select guest</MenuItem>
                            {guests.map((guest) => <MenuItem key={guest.id} value={guest.id}>{guest.firstName} {guest.lastName}</MenuItem>)}
                            <MenuItem value='new'>Add a new guest</MenuItem>
                        </TextField>
                        {guestId === 'new' && (
                            <GuestContactFields
                                firstName={{value: firstName, onChange: (event) => setFirstName(event.target.value)}}
                                lastName={{value: lastName, onChange: (event) => setLastName(event.target.value)}}
                                phoneNumber={{value: phoneNumber, onChange: (event) => setPhoneNumber(event.target.value)}}
                                email={{value: email, onChange: (event) => setEmail(event.target.value)}}
                            />
                        )}
                        <TextField label='Reserved by' select value={reservedBy} onChange={(event) => setReservedBy(event.target.value)}>
                            {!operators.some((operator) => operator.id === reservedBy) && <MenuItem value={reservedBy}>{reservedBy === userId ? 'Me' : 'Current assignee'}</MenuItem>}
                            {operators.map((operator) => <MenuItem key={operator.id} value={operator.id}>{operator.label}</MenuItem>)}
                        </TextField>
                        <TextField label='Service date' type='date' value={date} onChange={(event) => changeServiceDate(event.target.value)} slotProps={{inputLabel: {shrink: true}}} />
                        <Stack direction={{xs: 'column', sm: 'row'}} spacing={1}>
                            <TextField label='Starts' type='datetime-local' value={start} onChange={(event) => setStart(event.target.value)} slotProps={{inputLabel: {shrink: true}}} fullWidth />
                            <TextField label='Ends' type='datetime-local' value={end} onChange={(event) => setEnd(event.target.value)} slotProps={{inputLabel: {shrink: true}}} fullWidth />
                        </Stack>
                        <Typography variant='caption' color='text.secondary'>Times use {timeZone}. Service dates can include bookings after midnight.</Typography>
                        <Stack direction={{xs: 'column', sm: 'row'}} spacing={1}>
                            <TextField select label='Table' value={tableId} onChange={(event) => setTableId(event.target.value)} fullWidth>
                                <MenuItem value=''>Unassigned</MenuItem>
                                {tables.map((table) => <MenuItem key={table.id} value={table.id}>{table.label} · {table.capacity} seats</MenuItem>)}
                            </TextField>
                            <TextField label='Guests' type='number' value={count} onChange={(event) => setCount(event.target.value)} slotProps={{htmlInput: {min: 1}}} />
                        </Stack>
                        <TextField select label='Status' value={status} onChange={(event) => setStatus(event.target.value as ReservationStatus)}>
                            {(['pending', 'confirmed', 'arrived', 'checked_in', 'waiting', 'completed', 'cancelled', 'no_show'] as const)
                                .map((value) => <MenuItem key={value} value={value}>{value.replaceAll('_', ' ')}</MenuItem>)}
                        </TextField>
                        <TextField label='Notes' value={notes} onChange={(event) => setNotes(event.target.value)} multiline minRows={2} />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{px: 3, pb: 2}}>
                    <Button onClick={onClose} disabled={pending}>Cancel</Button>
                    <Button type='submit' variant='contained' disabled={pending}>Save reservation</Button>
                </DialogActions>
            </Stack>
        </Dialog>
    );
}

export default ScheduleReservationEditor;
