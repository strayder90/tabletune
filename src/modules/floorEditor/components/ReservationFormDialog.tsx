import React, {useState, useEffect, useCallback} from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    TextField,
    MenuItem,
    LinearProgress,
    Alert,
    Typography,
} from '@mui/material';
import PersonAddOutlinedIcon from '@mui/icons-material/PersonAddOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';

import {useFindOrCreateGuest} from '@/hooks/guests.hooks';
import {useCreateReservation, useUpdateReservation, useDeleteReservation} from '@/hooks/reservations.hooks';
import {useAppSelector} from '@/redux/hooks';
import {selectUser} from '@/redux/authentication/authenticationSelectors';
import type {Reservation, ReservationStatus} from '@/types/firestore';

function createUserId(user: {uid: string} | null): string {
    return user?.uid ?? '';
}

interface ReservationFormDialogProps {
    open: boolean;
    onClose: () => void;
    tableLabel: string;
    tableId: string;
    eventId: string;
    venueId: string;
    organizationId: string;
    existingReservation?: Reservation;
}

function ReservationFormDialog({
    open,
    onClose,
    tableLabel,
    tableId,
    eventId,
    venueId,
    organizationId,
    existingReservation,
}: ReservationFormDialogProps): React.JSX.Element {
    const user = useAppSelector(selectUser);
    const userId = createUserId(user);

    const findOrCreateGuest = useFindOrCreateGuest();
    const createReservation = useCreateReservation();
    const updateReservation = useUpdateReservation();
    const deleteReservation = useDeleteReservation();

    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [phone, setPhone] = useState('');
    const [guestsCount, setGuestsCount] = useState(1);
    const [notes, setNotes] = useState('');
    const [status, setStatus] = useState<ReservationStatus>('pending');

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isEditMode = !!existingReservation;

    // Reset form when dialog opens or existingReservation changes
    useEffect(() => {
        if (open) {
            if (existingReservation) {
                setGuestsCount(existingReservation.guestsCount);
                setNotes(existingReservation.notes);
                setStatus(existingReservation.status);
            } else {
                setFirstName('');
                setLastName('');
                setPhone('');
                setGuestsCount(1);
                setNotes('');
                setStatus('pending');
            }
            setError(null);
            setIsLoading(false);
        }
    }, [open, existingReservation]);

    const handleClose = useCallback(() => {
        if (isLoading) return;
        onClose();
    }, [isLoading, onClose]);

    const handleSubmit = useCallback(async () => {
        setIsLoading(true);
        setError(null);

        try {
            if (isEditMode && existingReservation) {
                await updateReservation.mutateAsync({
                    reservationId: existingReservation.id,
                    data: {status, guestsCount, notes: notes || ''},
                });
            } else {

                if (!firstName.trim() || !lastName.trim() || !phone.trim()) {
                    setError('Guest name and phone are required');
                    setIsLoading(false);

                    return;
                }

                const guestId = await findOrCreateGuest.mutateAsync({
                    organizationId,
                    firstName: firstName.trim(),
                    lastName: lastName.trim(),
                    phone: phone.trim(),
                });

                await createReservation.mutateAsync({
                    organizationId,
                    venueId,
                    eventId,
                    guestId,
                    tableId,
                    guestsCount,
                    notes: notes || '',
                    createdBy: userId,
                });
            }

            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An unexpected error occurred');
        } finally {
            setIsLoading(false);
        }
    }, [
        isEditMode,
        existingReservation,
        updateReservation,
        status,
        guestsCount,
        notes,
        firstName,
        lastName,
        phone,
        findOrCreateGuest,
        organizationId,
        createReservation,
        venueId,
        eventId,
        tableId,
        userId,
        onClose,
    ]);

    const handleDelete = useCallback(async () => {
        if (!existingReservation) return;

        const confirmed = window.confirm(
            `Delete reservation for table "${tableLabel}"? This action cannot be undone.`
        );

        if (!confirmed) return;

        setIsLoading(true);
        setError(null);

        try {
            await deleteReservation.mutateAsync(existingReservation.id);
            onClose();
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to delete reservation');
        } finally {
            setIsLoading(false);
        }
    }, [existingReservation, deleteReservation, onClose, tableLabel]);

    const isFormValid = isEditMode
        ? guestsCount > 0
        : guestsCount > 0 && firstName.trim() !== '' && lastName.trim() !== '' && phone.trim() !== '';

    const dialogTitle = isEditMode ? 'Edit Reservation' : 'New Reservation';

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            maxWidth='xs'
            fullWidth
            slotProps={{
                paper: {
                    sx: {
                        borderRadius: '16px',
                        bgcolor: 'background.paper',
                        backgroundImage: 'none',
                    },
                },
            }}
        >
            {isLoading && <LinearProgress sx={{position: 'absolute', top: 0, left: 0, right: 0}} />}

            <DialogTitle sx={{display: 'flex', alignItems: 'center', gap: 1, pb: 1}}>
                {isEditMode ? <EditOutlinedIcon fontSize='small' /> : <PersonAddOutlinedIcon fontSize='small' />}
                <Typography variant='body1' sx={{fontWeight: 600}}>
                    {dialogTitle}
                </Typography>
            </DialogTitle>

            <DialogContent sx={{pt: 1}}>
                {error && (
                    <Alert severity='error' sx={{mb: 2, borderRadius: 2}} onClose={() => setError(null)}>
                        {error}
                    </Alert>
                )}

                {!isEditMode && (
                    <>
                        <TextField
                            label='First Name'
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            fullWidth
                            size='small'
                            required
                            sx={{mb: 2}}
                            disabled={isLoading}
                        />
                        <TextField
                            label='Last Name'
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            fullWidth
                            size='small'
                            required
                            sx={{mb: 2}}
                            disabled={isLoading}
                        />
                        <TextField
                            label='Phone'
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            fullWidth
                            size='small'
                            required
                            placeholder='+1 (555) 000-0000'
                            sx={{mb: 2}}
                            disabled={isLoading}
                        />
                    </>
                )}

                <TextField
                    label='Guests Count'
                    type='number'
                    value={guestsCount}
                    onChange={(e) => setGuestsCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    fullWidth
                    size='small'
                    required
                    slotProps={{htmlInput: {min: 1}}}
                    sx={{mb: 2}}
                    disabled={isLoading}
                />

                <TextField
                    label='Notes'
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    fullWidth
                    size='small'
                    multiline
                    rows={2}
                    sx={{mb: 2}}
                    disabled={isLoading}
                />

                <TextField
                    select
                    label='Status'
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ReservationStatus)}
                    fullWidth
                    size='small'
                    disabled={isLoading}
                >
                    <MenuItem value='pending'>Pending</MenuItem>
                    <MenuItem value='confirmed'>Confirmed</MenuItem>
                </TextField>
            </DialogContent>

            <DialogActions sx={{px: 3, pb: 2, gap: 1, flexDirection: {xs: 'column-reverse', sm: 'row'}}}>
                {isEditMode && (
                    <Button
                        onClick={handleDelete}
                        color='error'
                        variant='contained'
                        disabled={isLoading}
                        sx={{width: {xs: '100%', sm: 'auto'}, borderRadius: 1.5, textTransform: 'none', fontWeight: 600}}
                    >
                        Delete
                    </Button>
                )}
                <Button
                    onClick={handleClose}
                    disabled={isLoading}
                    variant='outlined'
                    sx={{width: {xs: '100%', sm: 'auto'}, borderRadius: 1.5, textTransform: 'none', fontWeight: 600}}
                >
                    Cancel
                </Button>
                <Button
                    onClick={handleSubmit}
                    variant='contained'
                    disabled={!isFormValid || isLoading}
                    sx={{
                        width: {xs: '100%', sm: 'auto'},
                        borderRadius: 1.5,
                        textTransform: 'none',
                        fontWeight: 600,
                        background: 'linear-gradient(135deg, #5B8CFF 0%, #7C5CFC 100%)',
                        boxShadow: '0 4px 16px rgba(91, 140, 255, 0.25)',
                        '&:hover': {
                            background: 'linear-gradient(135deg, #4A7AE8 0%, #6B4BEB 100%)',
                            boxShadow: '0 6px 20px rgba(91, 140, 255, 0.35)',
                        },
                    }}
                >
                    {isEditMode ? 'Update' : 'Create'}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ReservationFormDialog;
