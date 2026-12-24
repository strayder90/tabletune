import ConfirmDialog from '@modules/app/components/ConfirmDialog';
import type {ConfirmDialogProps} from '@modules/app/components/ConfirmDialog';

type ConfirmDeleteDialogProps = Omit<ConfirmDialogProps, 'busy' | 'confirmLabel' | 'cancelLabel'> & {deleting: boolean};

function ConfirmDeleteDialog({deleting, ...props}: ConfirmDeleteDialogProps) {
    return <ConfirmDialog {...props} busy={deleting} confirmLabel={deleting ? 'Deleting...' : 'Delete'} />;
}

export default ConfirmDeleteDialog;
