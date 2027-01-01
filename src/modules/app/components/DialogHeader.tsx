import type {ReactNode} from 'react';
import {DialogTitle, Divider, IconButton, Stack, Typography} from '@mui/material';
import Close from '@mui/icons-material/Close';

interface DialogHeaderProps {
    title: string;
    titleId?: string;
    /** Line under the title; plain text gets the standard style. */
    detail?: ReactNode;
    /** Usually a `GradientAvatar`. */
    avatar?: ReactNode;
    closeLabel?: string;
    closeDisabled?: boolean;
    /** Left out for a window that has only one way on. */
    onClose?: () => void;
}

function DialogHeader({title, titleId, detail, avatar, closeLabel = 'Close dialog', closeDisabled, onClose}: DialogHeaderProps) {
    return (
        <DialogTitle component='div' sx={{px: 2, py: 2}}>
            <Stack direction='row' spacing={2} sx={{alignItems: 'center'}}>
                {avatar}
                {avatar && <Divider orientation='vertical' flexItem />}
                <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                    <Typography component='h2' id={titleId} sx={{fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.3, overflowWrap: 'anywhere'}}>{title}</Typography>
                    {typeof detail === 'string'
                        ? <Typography variant='body2' sx={{color: 'text.secondary', overflowWrap: 'anywhere'}}>{detail}</Typography>
                        : detail}
                </Stack>
                {onClose && <IconButton
                    aria-label={closeLabel}
                    onClick={onClose}
                    disabled={closeDisabled}
                    sx={{alignSelf: 'flex-start', width: 44, height: 44, borderRadius: '12px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground', color: 'text.primary'}}
                >
                    <Close />
                </IconButton>}
            </Stack>
        </DialogTitle>
    );
}

export default DialogHeader;
