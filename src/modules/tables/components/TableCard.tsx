import React, {useCallback, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Box, IconButton, Menu, MenuItem, ListItemIcon, ListItemText,
    Stack, Typography, useTheme,
} from '@mui/material';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import ChevronRight from '@mui/icons-material/ChevronRight';
import GroupRounded from '@mui/icons-material/GroupRounded';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';
import MoreVertOutlined from '@mui/icons-material/MoreVertOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';

import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import DetailRow from '@modules/app/components/DetailRow';
import StatusPill from '@modules/app/components/StatusPill';
import type {Reservation, Table, TableStatus} from '@/types/firestore';
import {formatDateDayMonthYear} from '@utils/date-utils';

const STATUS_DISPLAY: Record<TableStatus, {label: string; color: string}> = {
    free: {label: 'Available', color: '#9E9E9E'},
    reserved: {label: 'Reserved', color: '#2196F3'},
    occupied: {label: 'Occupied', color: '#FF9800'},
};

interface TableCardProps {
    table: Table;
    eventId?: string;
    floorMapSnapshotId?: string | null;
    showMenu?: boolean;
    onCardClick?: (tableId: string) => void;
    /** Derived status override — when present, used instead of table.status */
    statusOverride?: TableStatus;
    /** Reservation assigned to this table — when provided, card shows reservation data */
    reservation?: Pick<Reservation, 'date' | 'time' | 'guestsCount'>;
    /** Resolved guest name for the reservation */
    guestName?: string;
}

function TableCard({table, eventId, floorMapSnapshotId, showMenu = true, onCardClick, statusOverride, reservation, guestName}: TableCardProps): React.JSX.Element {
    const navigate = useNavigate();
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [menuOrigin, setMenuOrigin] = useState<{vertical: 'top' | 'bottom'; horizontal: 'right'}>({vertical: 'bottom', horizontal: 'right'});
    const menuClickGuard = useRef(false);

    const handleCardClick = useCallback(() => {
        // Guard: ignore click if menu was open (closing menu triggers card click propagation)
        if (menuClickGuard.current) return;

        if (onCardClick) {
            onCardClick(table.id);
        } else if (eventId) {
            if (floorMapSnapshotId) {
                navigate(`/operations/events/${eventId}/floors/${floorMapSnapshotId}`);
            } else {
                navigate(`/events/${eventId}/floor`);
            }
        }
    }, [eventId, floorMapSnapshotId, navigate, table.id, onCardClick]);

    const handleMenuOpen = useCallback((e: React.MouseEvent<HTMLElement>) => {
        e.stopPropagation();
        menuClickGuard.current = true;
        const rect = e.currentTarget.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        setMenuOrigin({
            vertical: spaceBelow < 220 ? 'top' : 'bottom',
            horizontal: 'right',
        });
        setAnchorEl(e.currentTarget);
    }, []);

    const handleMenuClose = useCallback(() => {
        setAnchorEl(null);
        // Clear guard after current event loop tick so card click sees it as blocked
        setTimeout(() => { menuClickGuard.current = false; }, 0);
    }, []);

    const {palette} = useTheme();
    const status = statusOverride ?? 'free';
    const {label: statusLabel, color} = STATUS_DISPLAY[status];
    const statusColor = palette.mode === 'dark' ? color :
        {free: palette.text.secondary, reserved: palette.info.dark, occupied: palette.warning.dark}[status];
    const shorthandMatch = /^T(\d+)$/i.exec(table.label);
    const presentationLabel = shorthandMatch
        ? `Table ${shorthandMatch[1]}`
        : table.label;

    return (
        <CardFrame accentColor={statusColor} onClick={onCardClick || eventId ? handleCardClick : undefined}>
            <Stack direction='row' spacing={1.75} sx={{alignItems: 'center'}}>
                <Stack
                    sx={{
                        alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 68, height: 68,
                        borderRadius: '14px', border: 1, borderColor: 'glassBorder', bgcolor: 'glassBackground',
                    }}
                >
                    <TableRestaurantOutlined sx={{fontSize: 30, color: statusColor}} />
                </Stack>

                <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                    <Typography noWrap title={presentationLabel} sx={{fontSize: '1.2rem', fontWeight: 700, color: 'text.primary', pr: 3}}>
                        {presentationLabel}
                    </Typography>
                    {reservation ? (
                        <Stack direction='row' useFlexGap sx={{flexWrap: 'wrap', columnGap: 2, rowGap: 0.5}}>
                            <CardMeta Icon={CalendarTodayRounded}>{formatDateDayMonthYear(reservation.date)}</CardMeta>
                            <CardMeta Icon={AccessTimeRounded}>{reservation.time}</CardMeta>
                        </Stack>
                    ) : (
                        <Typography variant='body2' sx={{color: 'text.secondary'}}>No data to show.</Typography>
                    )}
                </Stack>

                {!showMenu && <ChevronRight sx={{position: 'absolute', top: 18, right: 14, fontSize: 22, color: 'text.secondary'}} />}
            </Stack>

            {reservation && (
                <Box sx={{py: 0.75, borderTop: 1, borderBottom: 1, borderColor: 'divider'}}>
                    <DetailRow label='Guest' Icon={PersonOutlined} iconColor='text.secondary'>
                        <Box component='span' sx={{fontWeight: 600}}>{guestName || 'Unknown'}</Box>
                    </DetailRow>
                </Box>
            )}

            {/* Pushed down so a free table lines up with a taller reserved one beside it. */}
            <Stack direction='row' sx={{alignItems: 'center', gap: 1, mt: 'auto'}}>
                {reservation && (
                    <CardMeta Icon={GroupRounded}>
                        {`${reservation.guestsCount} ${reservation.guestsCount === 1 ? 'guest' : 'guests'}`}
                    </CardMeta>
                )}
                <Box sx={{ml: 'auto'}}>
                    <StatusPill label={statusLabel} color={statusColor} />
                </Box>
            </Stack>

            {/* Three-dot menu (hidden by default) */}
            {showMenu && (
                <IconButton
                    size='small'
                    onClick={handleMenuOpen}
                    sx={{position: 'absolute', top: 8, right: 8, color: 'text.disabled'}}
                >
                    <MoreVertOutlined fontSize='small' />
                </IconButton>
            )}
            {showMenu && (<Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
                transformOrigin={{horizontal: 'right', vertical: menuOrigin.vertical === 'top' ? 'bottom' : 'top'}}
                anchorOrigin={{horizontal: 'right', vertical: menuOrigin.vertical}}
                slotProps={{paper: {sx: {bgcolor: 'backgroundSurface', border: '1px solid', borderColor: 'borderPrimary', borderRadius: 2, minWidth: 160, zIndex: 1500}}}}
            >
                <MenuItem onClick={handleMenuClose} sx={{gap: 1, py: 1}}>
                    <ListItemIcon sx={{minWidth: 0}}><EditOutlined fontSize='small' sx={{color: 'text.secondary'}} /></ListItemIcon>
                    <ListItemText><Typography variant='body2'>Edit</Typography></ListItemText>
                </MenuItem>
                <MenuItem onClick={handleMenuClose} sx={{gap: 1, py: 1}}>
                    <ListItemIcon sx={{minWidth: 0}}><EventAvailableOutlined fontSize='small' sx={{color: 'text.secondary'}} /></ListItemIcon>
                    <ListItemText><Typography variant='body2'>Reserve</Typography></ListItemText>
                </MenuItem>
                <MenuItem onClick={handleMenuClose} sx={{gap: 1, py: 1}}>
                    <ListItemIcon sx={{minWidth: 0}}><BlockOutlined fontSize='small' sx={{color: 'error.main'}} /></ListItemIcon>
                    <ListItemText><Typography variant='body2'>Mark Out of Service</Typography></ListItemText>
                </MenuItem>
                <MenuItem onClick={handleMenuClose} sx={{gap: 1, py: 1}}>
                    <ListItemIcon sx={{minWidth: 0}}><DeleteOutlined fontSize='small' sx={{color: 'error.main'}} /></ListItemIcon>
                    <ListItemText><Typography variant='body2' sx={{color: 'text.primary'}}>Delete</Typography></ListItemText>
                </MenuItem>
            </Menu>)}
        </CardFrame>
    );
}

export default TableCard;
