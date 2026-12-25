import {IconButton, Stack, Tooltip} from '@mui/material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EditOutlined from '@mui/icons-material/EditOutlined';

import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';

/** Last cell of a table row that opens on click: Edit, when the role may use it, and the arrow. */
function RowEditAction({label, onEdit}: {label: string; onEdit?: () => void}) {
    return (
        <Stack direction='row' spacing={1} sx={{alignItems: 'center', justifyContent: 'flex-end'}}>
            {onEdit && (
                <Tooltip title={label}>
                    <IconButton
                        onClick={(event) => {
                            event.stopPropagation();
                            onEdit();
                        }}
                        sx={roundIconButtonSx}
                    >
                        <EditOutlined sx={{fontSize: 20}} />
                    </IconButton>
                </Tooltip>
            )}
            <ChevronRight sx={{fontSize: 22}} />
        </Stack>
    );
}

export default RowEditAction;
