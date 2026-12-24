import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import {useDeleteReservation} from '@/hooks/reservations.hooks';

interface DeleteReservationDialogProps {
    /** The reservation to delete; `null` keeps the dialog closed. */
    reservationId: string | null;
    onClose: () => void;
    onDeleted: () => void;
}

/** Asks before deleting a reservation, and stays open with the reason when that fails. */
function DeleteReservationDialog({reservationId, onClose, onDeleted}: DeleteReservationDialogProps) {
    const remove = useDeleteReservation();

    const handleClose = () => {
        remove.reset();
        onClose();
    };

    const handleConfirm = () => {
        if (reservationId && !remove.isPending) remove.mutate(reservationId, {onSuccess: onDeleted});
    };

    return (
        <ConfirmDeleteDialog
            open={Boolean(reservationId)}
            title='Delete Reservation?'
            deleting={remove.isPending}
            error={remove.error?.message}
            onClose={handleClose}
            onConfirm={handleConfirm}
        >
            Are you sure you want to delete this reservation?
        </ConfirmDeleteDialog>
    );
}

export default DeleteReservationDialog;
