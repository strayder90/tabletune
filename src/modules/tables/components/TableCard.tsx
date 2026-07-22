import React, {useCallback, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Box, IconButton, Menu, MenuItem, ListItemIcon, ListItemText,
    Typography,
} from '@mui/material';
import {
    MoreVertOutlined, EditOutlined,
    EventAvailableOutlined, BlockOutlined, DeleteOutlined,
    PlaceOutlined, PeopleOutlined, ScheduleOutlined, CalendarMonthOutlined,
} from '@mui/icons-material';

import type {Table} from '@/types/firestore';

const STATUS_DISPLAY: Record<string, {label: string; color: string; bgColor: string; dotColor: string}> = {
    free:      {label: 'Available',     color: '#9E9E9E',  bgColor: 'rgba(158, 158, 158, 0.12)', dotColor: '#9E9E9E'},
    reserved:  {label: 'Reserved',      color: '#2196F3',  bgColor: 'rgba(33, 150, 243, 0.12)',  dotColor: '#2196F3'},
    occupied:  {label: 'Occupied',      color: '#FF9800',  bgColor: 'rgba(255, 152, 0, 0.12)',   dotColor: '#FF9800'},
};

function formatTableNumber(label: string): string {
    const num = label.replace(/\D/g, '');

    return num ? num.padStart(2, '0') : label;
}

interface TableCardProps {
    table: Table;
    venueName: string;
    eventId?: string;
    showMenu?: boolean;
    onCardClick?: (tableId: string) => void;
    /** Derived status override — when present, used instead of table.status */
    statusOverride?: import('@/types/firestore').TableStatus;
}

function TableCard({table, venueName, eventId, showMenu = true, onCardClick, statusOverride}: TableCardProps): React.JSX.Element {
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
            navigate(`/events/${eventId}/floor?highlight=${table.id}`);
        }
    }, [eventId, navigate, table.id, onCardClick]);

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

    const effectiveStatus = statusOverride ?? 'free';
    const statusInfo = STATUS_DISPLAY[effectiveStatus] ?? {label: 'Unknown', color: '#9E9E9E', bgColor: 'rgba(158, 158, 158, 0.10)', dotColor: '#9E9E9E'};
    const statusHex = statusInfo.dotColor;
    const tableNumber = formatTableNumber(table.label);

    return (
        <Box onClick={handleCardClick}
            sx={(theme) => ({
                position: 'relative',
                display: 'flex', alignItems: 'center', gap: 2,
                padding: '20px',
                borderRadius: '20px',
                background: `linear-gradient(135deg, ${theme.palette.backgroundSurface}, ${statusHex}06)`,
                border: `1px solid ${effectiveStatus === 'free' ? theme.palette.borderPrimary : `${statusHex}44`}`,
                cursor: eventId ? 'pointer' : 'default',
                transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
                WebkitTapHighlightColor: 'transparent',
                boxShadow: effectiveStatus === 'free'
                    ? `0 1px 2px rgba(0,0,0,0.3), 0 8px 24px rgba(0,0,0,0.1)`
                    : `0 1px 2px ${statusHex}10, 0 8px 24px ${statusHex}12, 0 0 0 1px ${statusHex}08`,
                overflow: 'hidden',
                '&::before': effectiveStatus !== 'free' ? {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: '4px',
                    background: `linear-gradient(180deg, ${statusHex}, ${statusHex}cc)`,
                    borderTopLeftRadius: '20px',
                    borderBottomLeftRadius: '20px',
                } : {},
                '&:hover': eventId ? {
                    transform: 'translateY(-2px)',
                    boxShadow: effectiveStatus === 'free'
                        ? `0 1px 2px rgba(158,158,158,0.15), 0 12px 32px rgba(158,158,158,0.12), 0 0 0 1px rgba(158,158,158,0.30)`
                        : `0 1px 2px ${statusHex}10, 0 12px 32px ${statusHex}18, 0 0 0 1px ${statusHex}55`,
                    borderColor: effectiveStatus === 'free' ? `${theme.palette.borderPrimary}dd` : statusHex,
                } : {},
                '&:active': {
                    backgroundColor: 'transparent',
                },
            })}
        >
            {/* Table Number — rounded square with status tint */}
            <Box sx={{
                width: {xs: 56, sm: 64}, height: {xs: 56, sm: 64},
                borderRadius: 2.5,
                bgcolor: effectiveStatus === 'free' ? 'backgroundSurfaceLight' : `${statusHex}14`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
            }}>
                <Typography sx={{fontWeight: 800, fontSize: {xs: '1.2rem', sm: '1.4rem'}, color: 'text.primary'}}>
                    {tableNumber}
                </Typography>
            </Box>

            {/* Center: Name + Location + Capacity */}
            <Box sx={{flex: 1, minWidth: 0}}>
                <Typography sx={{fontWeight: 700, fontSize: '0.9rem', color: 'text.primary', mb: 0.5}}>
                    {table.label}
                </Typography>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25}}>
                    <PlaceOutlined sx={{fontSize: 13, color: 'text.disabled', flexShrink: 0}} />
                    <Typography variant='caption' sx={{color: 'text.secondary', fontSize: '0.72rem'}}>
                        {venueName || '\u2014'}
                    </Typography>
                </Box>
                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                    <PeopleOutlined sx={{fontSize: 13, color: 'text.disabled', flexShrink: 0}} />
                    <Typography variant='caption' sx={{color: 'text.secondary', fontSize: '0.72rem'}}>
                        {table.capacity} {table.capacity === 1 ? 'guest' : 'guests'}
                    </Typography>
                </Box>
            </Box>

            {/* Right: Status Badge + Context Info */}
            <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0.5, flexShrink: 0}}>
                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1.25, py: 0.4, borderRadius: 1.5, bgcolor: statusInfo.bgColor}}>
                    <Box sx={{width: 6, height: 6, borderRadius: '50%', bgcolor: statusInfo.dotColor, flexShrink: 0}} />
                    <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', letterSpacing: '0.3px', color: statusInfo.color, lineHeight: 1}}>
                        {statusInfo.label}
                    </Typography>
                </Box>
                {effectiveStatus === 'occupied' && (
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.4}}>
                        <ScheduleOutlined sx={{fontSize: 11, color: 'text.disabled'}} />
                        <Typography variant='caption' sx={{fontSize: '0.6rem', color: 'text.disabled'}}>{'\u2014'}</Typography>
                    </Box>
                )}
                {effectiveStatus === 'reserved' && (
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 0.4}}>
                        <CalendarMonthOutlined sx={{fontSize: 11, color: 'text.disabled'}} />
                        <Typography variant='caption' sx={{fontSize: '0.6rem', color: 'text.disabled'}}>{'\u2014'}</Typography>
                    </Box>
                )}
            </Box>

            {/* Three-dot menu */}
            {showMenu && (
                <IconButton
                    size='small'
                    onClick={handleMenuOpen}
                    sx={{color: 'text.disabled', flexShrink: 0}}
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
        </Box>
    );
}

export default TableCard;
