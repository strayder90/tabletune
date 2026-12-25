import ConfirmDeleteDialog from '@modules/app/components/ConfirmDeleteDialog';
import type {DeleteEventDialogProps} from '@modules/events/types';

function DeleteEventDialog({
    open,
    eventName,
    isSubmitting,
    submitError,
    onClose,
    onConfirm,
}: DeleteEventDialogProps): React.JSX.Element {
    return (
        <ConfirmDeleteDialog
            open={open}
            title='Delete Event?'
            deleting={isSubmitting}
            error={submitError}
            onClose={onClose}
            onConfirm={onConfirm}
        >
            Are you sure you want to delete event <strong>{eventName}</strong>? All its reservations will be
            deleted too. This can&apos;t be undone.
        </ConfirmDeleteDialog>
    );
}

export default DeleteEventDialog;
