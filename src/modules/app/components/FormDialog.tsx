import type {ComponentProps, ReactNode, SubmitEvent} from 'react';
import {Box, DialogContent, Stack} from '@mui/material';

import AppBanner from '@modules/app/components/AppBanner';
import AppDialog from '@modules/app/components/AppDialog';
import DialogHeader from '@modules/app/components/DialogHeader';
import DialogProgress from '@modules/app/components/DialogProgress';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {FormLockContext} from '@modules/app/hooks/useFormLock';
import {isUnsafeToRepeat} from '@utils/errors/appError';
import type {ShownError} from '@utils/errors/types';
import {thinScrollbar} from '@utils/mui/thinScrollbar';

interface FormDialogProps {
    open: boolean;
    title: string;
    description?: ReactNode;
    avatar?: ReactNode;
    maxWidth?: number;
    /** Shows a progress bar along the top edge. */
    busy?: boolean;
    closeDisabled?: boolean;
    /** Something to know while saving. Stays in view above the fields. */
    notice?: string;
    /** Failed save. Stays in view above the fields. */
    error?: ShownError | null;
    /** What to do about the error in this form. */
    errorAction?: ComponentProps<typeof ErrorBanner>['action'];
    /** Lets the user dismiss the error. */
    onErrorClose?: () => void;
    onClose: () => void;
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
    /** Button row, usually `EntityFormActions`; it stays in view while the fields scroll. */
    actions: ReactNode;
    children: ReactNode;
}

/** Dialog with a header, a scrolling column of fields and a fixed button row. */
function FormDialog({
    open, title, description, avatar, maxWidth = 600, busy, closeDisabled, notice, error, errorAction, onErrorClose, onClose, onSubmit, actions, children,
}: FormDialogProps) {
    // The same thing could be there twice. Nobody can save again before somebody has looked.
    const isLocked = isUnsafeToRepeat(error);

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!busy && !isLocked) onSubmit(event);
    };

    return (
        <AppDialog open={open} onClose={onClose} maxWidth={maxWidth}>
            {busy && <DialogProgress />}
            <DialogHeader title={title} detail={description} avatar={avatar} closeDisabled={closeDisabled} onClose={onClose} />
            <Box component='form' onSubmit={handleSubmit} noValidate sx={{display: 'flex', flexDirection: 'column', minHeight: 0}}>
                {notice && <Box sx={{px: 2, pb: 1.5}}><AppBanner severity='warning'>{notice}</AppBanner></Box>}
                {error && <Box sx={{px: 2, pb: 1.5}}><ErrorBanner error={error} action={errorAction} onClose={isLocked ? undefined : onErrorClose} /></Box>}
                <DialogContent
                    dividers
                    // Focusable, so the fields can also be scrolled with the keyboard.
                    role='region'
                    aria-label={`${title} fields`}
                    tabIndex={0}
                    sx={{
                        px: 2, py: 1.5, borderColor: 'borderPrimary', borderBottom: 0,
                        ...thinScrollbar,
                    }}
                >
                    <Stack spacing={1.5}>{children}</Stack>
                </DialogContent>
                <FormLockContext value={isLocked}>{actions}</FormLockContext>
            </Box>
        </AppDialog>
    );
}

export default FormDialog;
