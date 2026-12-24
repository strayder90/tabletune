import type {ReactNode} from 'react';
import {DialogTitle, Divider, IconButton, Stack, Typography} from '@mui/material';
import {Close} from '@mui/icons-material';

import type {StaffMember} from '@modules/staff/types';
import StaffAvatar from '@modules/staff/components/StaffAvatar';

interface StaffDialogHeaderProps {
    title: string;
    /** Line under the title. */
    detail: ReactNode;
    /** Omitted while creating a user, who has no initials yet. */
    staff?: StaffMember;
    closeLabel: string;
    closeDisabled?: boolean;
    onClose: () => void;
}

function StaffDialogHeader({title, detail, staff, closeLabel, closeDisabled, onClose}: StaffDialogHeaderProps) {
    return (
        <DialogTitle component='div' sx={{px: 2, py: 2}}>
            <Stack direction='row' spacing={2} sx={{alignItems: 'center'}}>
                <StaffAvatar firstName={staff?.firstName} lastName={staff?.lastName} />
                <Divider orientation='vertical' flexItem />
                <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                    <Typography component='h2' sx={{fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.3, overflowWrap: 'anywhere'}}>{title}</Typography>
                    {detail}
                </Stack>
                <IconButton
                    aria-label={closeLabel}
                    onClick={onClose}
                    disabled={closeDisabled}
                    sx={{alignSelf: 'flex-start', width: 44, height: 44, borderRadius: '12px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground', color: 'text.primary'}}
                >
                    <Close />
                </IconButton>
            </Stack>
        </DialogTitle>
    );
}

export default StaffDialogHeader;
