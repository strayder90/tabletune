import {useRef, useState} from 'react';
import {Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, FormControlLabel, Grid, MenuItem, Stack, TextField, Typography} from '@mui/material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';
import {z} from 'zod';

import FormDialogTitle from '@modules/app/components/FormDialogTitle';
import FormTimePicker from '@modules/app/components/FormTimePicker';
import {dialogSlotProps} from '@constants';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';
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
    allowFollowingDay?: boolean;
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
    reservation, organizationId, venueId, userId, serviceDate, timeZone, defaultTime, initialTableId, allowFollowingDay, notice, tables, guests, operators, onClose,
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
    const submitting = useRef(false);
    const pending = create.isPending || update.isPending || findGuest.isPending;
    const tableLabel = tables.find((table) => table.id === tableId)?.label;

    async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();

        if (submitting.current) return;
        submitting.current = true;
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
        } finally {
            submitting.current = false;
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

    function changeEndTime(time: string) {
        if (!time || !start) {
            setEnd('');

            return;
        }

        const startDate = start.slice(0, 10);
        const endDate = time <= start.slice(11) ? shiftScheduleDate(startDate, 1) : startDate;

        setEnd(`${endDate}T${time}`);
    }

    function changeStartDay(nextDay: boolean) {
        const nextDate = nextDay ? shiftScheduleDate(date, 1) : date;
        const oldDate = start.slice(0, 10);
        const days = Math.round((Date.parse(nextDate) - Date.parse(oldDate)) / 86_400_000);

        if (!Number.isFinite(days)) return;

        setStart(`${nextDate}${start.slice(10)}`);

        if (end) setEnd(`${shiftScheduleDate(end.slice(0, 10), days)}${end.slice(10)}`);
    }

    return (
        <Dialog open onClose={pending ? undefined : onClose} fullWidth maxWidth='xs' slotProps={dialogSlotProps}
            sx={{'& .MuiPaper-root': {borderRadius: '20px'}}}>
            <Stack component='form' onSubmit={handleSubmit}>
                <FormDialogTitle title={reservation ? 'Edit Reservation' : 'New Reservation'} onClose={onClose} closeDisabled={pending}
                    detail={tableLabel ? (
                        <Typography variant='body2' sx={{mt: 0.25}}>
                            <Typography component='span' variant='body2' color='text.secondary'>Table{' — '}</Typography>
                            <Typography component='span' variant='body2' sx={{color: '#7C5CFC', fontWeight: 600}}>{tableLabel}</Typography>
                        </Typography>
                    ) : undefined} />
                <DialogContent sx={{px: 1.5, py: 1}}>
                    <Stack spacing={1.5} sx={{pt: 1}}>
                        {notice && <Alert severity='warning'>{notice}</Alert>}
                        {error && <Alert severity='error'>{error}</Alert>}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 12, sm: 8}}>
                                <TextField select size='small' label='Guest name' value={guestId} disabled={Boolean(reservation) || pending} onChange={(event) => setGuestId(event.target.value)} fullWidth>
                                    <MenuItem value=''>Select guest</MenuItem>
                                    {reservation && !guests.some((guest) => guest.id === guestId) && <MenuItem value={guestId}>Guest · {guestId}</MenuItem>}
                                    {guests.map((guest) => <MenuItem key={guest.id} value={guest.id}>{guest.firstName} {guest.lastName}</MenuItem>)}
                                    <MenuItem value='new'>Add a new guest</MenuItem>
                                </TextField>
                            </Grid>
                            <Grid size={{xs: 12, sm: 4}}>
                                <TextField label='Guests' size='small' type='number' value={count} onChange={(event) => setCount(event.target.value)} slotProps={{htmlInput: {min: 1}}} fullWidth />
                            </Grid>
                        </Grid>
                        {guestId === 'new' && (
                            <GuestContactFields
                                firstName={{value: firstName, onChange: (event) => setFirstName(event.target.value)}}
                                lastName={{value: lastName, onChange: (event) => setLastName(event.target.value)}}
                                phoneNumber={{value: phoneNumber, onChange: (event) => setPhoneNumber(event.target.value)}}
                                email={{value: email, onChange: (event) => setEmail(event.target.value)}}
                            />
                        )}
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 12, sm: 6}}>
                                <DatePicker label='Work date' value={date ? dayjs(date) : null} format='DD/MMM/YYYY' closeOnSelect
                                    slotProps={compactPickerSlotProps({disabled: pending, error: false, shrinkLabel: true})}
                                    onChange={(value) => { if (value?.isValid()) changeServiceDate(value.format('YYYY-MM-DD')); }} />
                            </Grid>
                            <Grid size={{xs: 12, sm: 6}}>
                                <TextField select size='small' label='Table' value={tableId} onChange={(event) => setTableId(event.target.value)} fullWidth>
                                    <MenuItem value=''>Unassigned</MenuItem>
                                    {tables.map((table) => <MenuItem key={table.id} value={table.id}>{table.label} · {table.capacity} seats</MenuItem>)}
                                </TextField>
                            </Grid>
                        </Grid>
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 6}}>
                                <FormTimePicker label='Starts' value={start.slice(11)}
                                    onChange={(time) => setStart(time ? `${start.slice(0, 10) || date}T${time}` : '')}
                                    options={{disabled: pending, error: false, shrinkLabel: true}} />
                            </Grid>
                            <Grid size={{xs: 6}}>
                                <FormTimePicker label='Ends' value={end.slice(11)} onChange={changeEndTime}
                                    options={{disabled: pending, error: false, shrinkLabel: true}} />
                            </Grid>
                        </Grid>
                        <Box>
                            {(allowFollowingDay || Boolean(start && start.slice(0, 10) !== date)) && (
                                <FormControlLabel control={<Checkbox size='small' checked={Boolean(start && start.slice(0, 10) !== date)}
                                    disabled={pending || !start} onChange={(event) => changeStartDay(event.target.checked)} />} label='Starts the following day' />
                            )}
                            <Typography variant='caption' color='text.secondary' sx={{display: 'block'}}>Times use {timeZone}. Ends after midnight roll into the next day.</Typography>
                        </Box>
                        <Grid container spacing={1.5}>
                            <Grid size={{xs: 12, sm: 6}}>
                                <TextField select size='small' label='Status' value={status} onChange={(event) => setStatus(event.target.value as ReservationStatus)} fullWidth>
                                    {(['pending', 'confirmed', 'arrived', 'checked_in', 'waiting', 'completed', 'cancelled', 'no_show'] as const)
                                        .map((value) => <MenuItem key={value} value={value}>{value.replaceAll('_', ' ')}</MenuItem>)}
                                </TextField>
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
                    <Box sx={{display: 'flex', gap: 1, width: {xs: '100%', sm: 'auto'}}}>
                        <Button onClick={onClose} variant='outlined' disabled={pending} size='small' fullWidth>Cancel</Button>
                        <Button type='submit' variant='contained' disabled={pending} size='small' fullWidth>{pending ? 'Saving...' : reservation ? 'Save' : 'Create'}</Button>
                    </Box>
                </DialogActions>
            </Stack>
        </Dialog>
    );
}

export default ScheduleReservationEditor;
