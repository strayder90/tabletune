import {Typography} from '@mui/material';

import ReservationConfirmationDialog from './ReservationConfirmationDialog';

interface AssignTableConfirmationProps {
    table: {id: string; label: string} | null;
    guestName: string;
    /** Clock time at which the next guests need the table. */
    until?: string;
    pending: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}

function AssignTableConfirmation({table, guestName, until, pending, onCancel, onConfirm}: AssignTableConfirmationProps) {
    return (
        <ReservationConfirmationDialog open={Boolean(table)} title='Assign Table' action='Assign' pendingAction='Assigning...'
            pending={pending} onCancel={onCancel} onConfirm={onConfirm}>
                <Typography variant='body2' sx={{color: 'text.secondary', mb: 1}}>
                    Assign <strong>{guestName}</strong> to table <strong>{table?.label}</strong>?
                </Typography>
                {until && <Typography variant='body2' sx={{color: 'warning.main', mb: 1}}>
                    The table is booked again, so they can stay until {until}.
                </Typography>}
                <Typography variant='caption' sx={{color: 'text.disabled'}}>
                    This will mark the reservation as confirmed and assign the table.
                </Typography>
        </ReservationConfirmationDialog>
    );
}

export default AssignTableConfirmation;
