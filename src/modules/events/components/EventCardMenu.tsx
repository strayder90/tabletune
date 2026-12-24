import {useState} from 'react';
import {Box, IconButton, Menu, MenuItem} from '@mui/material';
import {DeleteOutlined, EditOutlined, MoreVertRounded, StarBorder} from '@mui/icons-material';

import Can from '@modules/authorization/components/Can';
import type {EventCardProps} from '@modules/events/types';
import {PermissionAction} from '@/utils/permission';

interface EventCardMenuProps extends Pick<EventCardProps, 'onEdit' | 'onSetActive' | 'onDelete'> {
    isActive: boolean;
    canActivate: boolean;
}

/** The three dots of an event card. */
function EventCardMenu({isActive, canActivate, onEdit, onSetActive, onDelete}: EventCardMenuProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);

    const run = (action?: () => void) => () => {
        setAnchor(null);
        action?.();
    };

    return (
        <>
            <IconButton
                aria-label='Event options'
                onClick={(e) => {
                    e.stopPropagation();
                    setAnchor(e.currentTarget);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                sx={{
                    width: 44, height: 44, flexShrink: 0, color: 'text.primary',
                    bgcolor: 'glassBackground', border: 1, borderColor: 'glassBorder',
                    '&:hover': {bgcolor: 'backgroundSurfaceLight'},
                }}
            >
                <MoreVertRounded sx={{fontSize: 22}} />
            </IconButton>

            <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                onClick={(e) => e.stopPropagation()}
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
                sx={{'& .MuiPaper-root': {borderRadius: '12px'}}}
            >
                <Can resource='events' action={PermissionAction.UPDATE}>
                    <MenuItem onClick={run(onEdit)}>
                        <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                    {(isActive || canActivate) && (
                        <MenuItem onClick={run(onSetActive)}>
                            <StarBorder sx={{fontSize: 18, mr: 1.5, color: 'goldAccent'}} />
                            {isActive ? 'Deactivate' : 'Activate'}
                        </MenuItem>
                    )}
                </Can>
                <Can resource='events' action={PermissionAction.DELETE}>
                    <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                    <MenuItem onClick={run(onDelete)}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                        Delete
                    </MenuItem>
                </Can>
            </Menu>
        </>
    );
}

export default EventCardMenu;
