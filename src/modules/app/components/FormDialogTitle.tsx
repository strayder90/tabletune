import type {ReactNode} from 'react';
import {Box, DialogTitle, IconButton, Typography} from '@mui/material';
import {Close} from '@mui/icons-material';

interface FormDialogTitleProps {
    title: string;
    description?: string;
    detail?: ReactNode;
    onClose: () => void;
    closeDisabled?: boolean;
}

function FormDialogTitle({title, description, detail, onClose, closeDisabled = false}: FormDialogTitleProps) {
    return (
        <DialogTitle sx={{px: 3, pt: 2.5}}>
            <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
                <Box>
                    <Typography variant='h5' sx={{fontWeight: 700, fontSize: '1.25rem', letterSpacing: '-0.02em'}}>
                        {title}
                    </Typography>
                    {description && <Typography variant='body2' sx={{mt: '5px', color: 'text.disabled'}}>{description}</Typography>}
                    {detail}
                </Box>
                <IconButton onClick={onClose} size='small' aria-label='Close dialog' disabled={closeDisabled} sx={{color: 'text.disabled'}}>
                    <Close />
                </IconButton>
            </Box>
        </DialogTitle>
    );
}

export default FormDialogTitle;
