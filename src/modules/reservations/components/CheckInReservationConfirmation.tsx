import {Typography} from '@mui/material';

import type {ShownError} from '@utils/errors/types';

import ReservationConfirmationDialog from './ReservationConfirmationDialog';

interface CheckInReservationConfirmationProps {
    guestName: string;
    tableLabel: string;
    open: boolean;
    pending?: boolean;
    error?: ShownError | null;
    onCancel: () => void;
    onConfirm: () => void;
}

function CheckInReservationConfirmation({guestName, tableLabel, open, pending = false, error, onCancel, onConfirm}: CheckInReservationConfirmationProps) {
    return (
        <ReservationConfirmationDialog open={open} title='Check in Reservation' action='Check' pendingAction='Checking...'
            pending={pending} error={error} onCancel={onCancel} onConfirm={onConfirm}>
                <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                    Check in <strong>{guestName}</strong> at the table <strong>{tableLabel}</strong>?
                </Typography>
                <Typography variant='caption' sx={{color: 'text.secondary'}}>This will mark the reservation as checked in.</Typography>
        </ReservationConfirmationDialog>
    );
}

export default CheckInReservationConfirmation;
