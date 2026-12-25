import {MenuItem} from '@mui/material';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';

import CardMenu from '@modules/app/components/CardMenu';
import type {EventCardProps} from '@modules/events/types';

/** The three dots of an event card. */
function EventCardMenu({onEdit, onDelete}: Pick<EventCardProps, 'onEdit' | 'onDelete'>) {
    return (
        <CardMenu label='Event options'>
            {onEdit && (
                <MenuItem onClick={onEdit}>
                    <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                    Edit
                </MenuItem>
            )}
            {onDelete && (
                <MenuItem onClick={onDelete} sx={{borderTop: onEdit ? 1 : 0, borderColor: 'divider'}}>
                    <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                    Delete
                </MenuItem>
            )}
        </CardMenu>
    );
}

export default EventCardMenu;
