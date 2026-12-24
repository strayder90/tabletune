import {Box, MenuItem} from '@mui/material';
import {DeleteOutlined, EditOutlined, StarBorder} from '@mui/icons-material';

import CardMenu from '@modules/app/components/CardMenu';
import Can from '@modules/authorization/components/Can';
import type {EventCardProps} from '@modules/events/types';
import {PermissionAction} from '@/utils/permission';

interface EventCardMenuProps extends Pick<EventCardProps, 'onEdit' | 'onSetActive' | 'onDelete'> {
    isActive: boolean;
    canActivate: boolean;
}

/** The three dots of an event card. */
function EventCardMenu({isActive, canActivate, onEdit, onSetActive, onDelete}: EventCardMenuProps) {
    return (
        <CardMenu label='Event options'>
            <Can resource='events' action={PermissionAction.UPDATE}>
                <MenuItem onClick={() => onEdit?.()}>
                    <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                    Edit
                </MenuItem>
                {(isActive || canActivate) && (
                    <MenuItem onClick={() => onSetActive?.()}>
                        <StarBorder sx={{fontSize: 18, mr: 1.5, color: 'goldAccent'}} />
                        {isActive ? 'Deactivate' : 'Activate'}
                    </MenuItem>
                )}
            </Can>
            <Can resource='events' action={PermissionAction.DELETE}>
                <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                <MenuItem onClick={() => onDelete?.()}>
                    <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                    Delete
                </MenuItem>
            </Can>
        </CardMenu>
    );
}

export default EventCardMenu;
