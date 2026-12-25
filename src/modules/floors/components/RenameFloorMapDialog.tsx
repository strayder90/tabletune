import React, {useEffect, useState, useRef} from 'react';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import DriveFileRenameOutlineOutlined from '@mui/icons-material/DriveFileRenameOutlineOutlined';

import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import FormField from '@modules/app/components/FormField';
import GradientAvatar from '@modules/app/components/GradientAvatar';
import type {RenameFloorMapDialogProps} from '@modules/floors/types';

function RenameFloorMapDialog({
    open,
    currentName,
    onClose,
    onSubmit,
    isSubmitting,
    submitError,
}: RenameFloorMapDialogProps): React.JSX.Element {
    const [newName, setNewName] = useState<string>(currentName);
    const [error, setError] = useState<string>('');
    const inputRef = useRef<HTMLInputElement>(null);

    // Reset and select-all when dialog opens
    useEffect(() => {
        if (open) {
            setNewName(currentName);
            setError('');

            // Select all text after render
            setTimeout(() => {
                if (inputRef.current) {
                    inputRef.current.focus();
                    inputRef.current.select();
                }
            }, 0);
        }
    }, [open, currentName]);

    function handleClose(): void {
        if (!isSubmitting) {
            onClose();
        }
    }

    function handleSubmit(): void {
        const trimmed = newName.trim();

        if (!trimmed) {
            setError('Name cannot be empty');

            return;
        }

        onSubmit(trimmed);
    }

    return (
        <FormDialog
            open={open}
            title='Rename Floor Map'
            avatar={<GradientAvatar><DriveFileRenameOutlineOutlined /></GradientAvatar>}
            maxWidth={444}
            busy={isSubmitting}
            closeDisabled={isSubmitting}
            error={submitError}
            onClose={handleClose}
            onSubmit={handleSubmit}
            actions={<EntityFormActions editing submitting={isSubmitting} saveDisabled={isSubmitting} onClose={handleClose} />}
        >
            <FormField
                label='Name'
                Icon={BadgeOutlined}
                value={newName}
                onChange={(e) => {
                    setNewName(e.target.value);
                    setError('');
                }}
                autoFocus
                disabled={isSubmitting}
                error={Boolean(error)}
                helperText={error}
                inputRef={inputRef}
            />
        </FormDialog>
    );
}

export default RenameFloorMapDialog;
