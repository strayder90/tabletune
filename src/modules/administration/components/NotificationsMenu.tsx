import {useState} from 'react';
import {Badge, Box, IconButton, Menu, MenuItem, Typography} from '@mui/material';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import {Link} from 'react-router-dom';

import AttentionRow from '@modules/administration/components/AttentionRow';
import type {AttentionItem} from '@modules/administration/utils/attention';
import {roundIconButtonSx} from '@utils/mui/roundIconButtonSx';

interface NotificationsMenuProps {
    items: readonly AttentionItem[];
    /** Something is still loading or could not be loaded, so nothing waiting may not be the whole truth. */
    isIncomplete: boolean;
}

/** The same as "Needs attention" on the Overview, within reach of every tab. */
function NotificationsMenu({items, isIncomplete}: NotificationsMenuProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const total = items.reduce((sum, {count}) => sum + count, 0);

    return (
        <>
            <IconButton
                aria-label={total > 0 ? `Notifications, ${total} open` : 'Notifications'}
                aria-haspopup='menu'
                aria-expanded={Boolean(anchor)}
                onClick={(event) => setAnchor(event.currentTarget)}
                sx={roundIconButtonSx}
            >
                <Badge badgeContent={total} max={99} color='error'><NotificationsNoneRounded sx={{fontSize: 22}} /></Badge>
            </IconButton>
            <Menu
                anchorEl={anchor}
                open={Boolean(anchor)}
                onClose={() => setAnchor(null)}
                anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
                transformOrigin={{vertical: 'top', horizontal: 'right'}}
                slotProps={{paper: {sx: {borderRadius: '14px', mt: 0.5, width: 320, maxWidth: 'calc(100vw - 32px)'}}, list: {'aria-label': 'Notifications'}}}
            >
                {items.map((item) => (
                    <MenuItem key={item.key} component={Link} to={item.path} aria-label={`${item.label}: ${item.count}`} onClick={() => setAnchor(null)} sx={{minHeight: 52}}>
                        <AttentionRow item={item} />
                    </MenuItem>
                ))}
                {(items.length === 0 || isIncomplete) && (
                    <Box component='li' role='none' sx={{px: 2, py: 1.5}}>
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>
                            {isIncomplete ? 'Not everything is loaded. The Overview shows what is missing.' : 'You’re all caught up.'}
                        </Typography>
                    </Box>
                )}
            </Menu>
        </>
    );
}

export default NotificationsMenu;
