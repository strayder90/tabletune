import {Box, MenuItem} from '@mui/material';
import {DeleteOutlined, EditOutlined} from '@mui/icons-material';

import CardMenu from '@modules/app/components/CardMenu';
import Can from '@modules/authorization/components/Can';
import type {EventCardProps} from '@modules/events/types';
import {PermissionAction} from '@/utils/permission';

/** The three dots of an event card. */
function EventCardMenu({onEdit, onDelete}: Pick<EventCardProps, 'onEdit' | 'onDelete'>) {
    return (
        <CardMenu label='Event options'>
            <Can resource='events' action={PermissionAction.UPDATE}>
                <MenuItem onClick={() => onEdit?.()}>
                    <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                    Edit
                </MenuItem>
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
