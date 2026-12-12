import React, {useCallback, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
    Box, IconButton, Menu, MenuItem, ListItemIcon, ListItemText,
    Typography,
} from '@mui/material';
import {
    AccountCircleOutlined, CalendarMonthOutlined, ChevronRight,
    PeopleOutlined, ScheduleOutlined,
    MoreVertOutlined, EditOutlined, EventAvailableOutlined, BlockOutlined, DeleteOutlined,
} from '@mui/icons-material';

import type {Reservation, Table} from '@/types/firestore';
import {formatDateDayMonthYear} from '@utils/date-utils';

const STATUS_DISPLAY: Record<string, {label: string; color: string; bgColor: string; dotColor: string}> = {
    free:      {label: 'Available',     color: '#9E9E9E',  bgColor: 'rgba(158, 158, 158, 0.12)', dotColor: '#9E9E9E'},
    reserved:  {label: 'Reserved',      color: '#2196F3',  bgColor: 'rgba(33, 150, 243, 0.12)',  dotColor: '#2196F3'},
    occupied:  {label: 'Occupied',      color: '#FF9800',  bgColor: 'rgba(255, 152, 0, 0.12)',   dotColor: '#FF9800'},
};

const DETAIL_GRID_COLUMNS = {xs: 'minmax(0, 1fr) minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 1fr)'};
const DETAIL_GRID_COLUMN_GAP = {xs: 1, sm: 2};
const RESERVATION_LEFT_COLUMN_WIDTH = {xs: 'calc(50% - 8px)', sm: 'calc(50% - 16px)'};

interface TableCardProps {
    table: Table;
    eventId?: string;
    floorMapSnapshotId?: string | null;
    showMenu?: boolean;
    onCardClick?: (tableId: string) => void;
    /** Derived status override — when present, used instead of table.status */
    statusOverride?: import('@/types/firestore').TableStatus;
    /** Reservation assigned to this table — when provided, card shows reservation data */
    reservation?: Reservation;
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

    const effectiveStatus = statusOverride ?? 'free';
    const statusInfo = STATUS_DISPLAY[effectiveStatus] ?? {label: 'Unknown', color: '#9E9E9E', bgColor: 'rgba(158, 158, 158, 0.10)', dotColor: '#9E9E9E'};
    const statusHex = statusInfo.dotColor;

    const hasReservation = !!reservation;
    const displayName = reservation ? (guestName || 'Unknown') : table.label;
    const shorthandMatch = /^T(\d+)$/i.exec(table.label);
    const presentationLabel = shorthandMatch
        ? `Table ${shorthandMatch[1]}`
        : table.label;

    return (
        <Box onClick={handleCardClick}
            sx={(theme) => ({
                position: 'relative',
                padding: '16px',
                borderRadius: '20px',
                background: `linear-gradient(135deg, ${theme.palette.backgroundSurface}, ${statusHex}06)`,
                border: `1px solid ${effectiveStatus === 'free' ? theme.palette.borderPrimary : `${statusHex}44`}`,
                cursor: eventId ? 'pointer' : 'default',
                transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
                WebkitTapHighlightColor: 'transparent',
                boxShadow: effectiveStatus === 'free'
                    ? '0 1px 2px rgba(0,0,0,0.3), 0 8px 24px rgba(0,0,0,0.1)'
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
                        ? '0 1px 2px rgba(158,158,158,0.15), 0 12px 32px rgba(158,158,158,0.12), 0 0 0 1px rgba(158,158,158,0.30)'
                        : `0 1px 2px ${statusHex}10, 0 12px 32px ${statusHex}18, 0 0 0 1px ${statusHex}55`,
                    borderColor: effectiveStatus === 'free' ? `${theme.palette.borderPrimary}dd` : statusHex,
                } : {},
                '&:active': {
                    backgroundColor: 'transparent',
                },
            })}
        >
            {/* Symmetric side tracks center the content while keeping the status rail at the right. */}
            <Box
                data-testid='table-card-main-layout'
                sx={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr)',
                    columnGap: {xs: 0, sm: 1},
                }}
            >
                <Box data-testid='table-card-content' sx={{gridColumn: '1 / -1', gridRow: 1, minWidth: 0}}>
                    {/* Table label — first field, bigger font */}
                    <Box
                        data-testid='table-card-heading-grid'
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: DETAIL_GRID_COLUMNS,
                            columnGap: DETAIL_GRID_COLUMN_GAP,
                        }}
                    >
                        <Typography sx={{
                            gridColumn: '1 / -1',
                            fontWeight: 700,
                            fontSize: {xs: '1.08rem', sm: '1.25rem'},
                            color: 'text.primary',
                            mb: 0.5,
                            lineHeight: 1.3,
                            textAlign: 'center',
                        }}>
                            {presentationLabel}
                        </Typography>
                    </Box>

                    {/* Free-table empty state stays within the centered heading column. */}
                    {!hasReservation && (
                        <Box sx={{minHeight: '4.272rem'}}>
                            <Typography sx={{fontSize: {xs: '0.78rem', sm: '0.86rem'}, color: 'text.secondary', lineHeight: 1.3}}>
                                No data to show.
                            </Typography>
                        </Box>
                    )}
                </Box>

                {hasReservation && (
                    <Box
                        data-testid='table-card-desktop-details'
                        sx={{
                            display: 'grid',
                            gridColumn: '1 / -1',
                            gridRow: 2,
                            gridTemplateColumns: 'minmax(0, 1fr)',
                            width: RESERVATION_LEFT_COLUMN_WIDTH,
                            justifySelf: 'start',
                            rowGap: {xs: 0.65, sm: 0.75},
                        }}
                    >
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1, minWidth: 0}}>
                            <AccountCircleOutlined sx={{fontSize: {xs: 15, sm: 16}, color: 'text.disabled', flexShrink: 0}} />
                            <Typography sx={{fontSize: {xs: '0.82rem', sm: '0.9rem'}, fontWeight: 400, color: 'text.primary', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                                {displayName}
                            </Typography>
                        </Box>
                        <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1, minWidth: 0}}>
                            <ScheduleOutlined sx={{fontSize: {xs: 15, sm: 16}, color: 'text.disabled', flexShrink: 0}} />
                            <Typography sx={{fontSize: {xs: '0.78rem', sm: '0.86rem'}, color: 'text.secondary', lineHeight: 1.3}}>
                                {reservation.time}
                            </Typography>
                        </Box>
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1, minWidth: 0}}>
                            <CalendarMonthOutlined sx={{fontSize: {xs: 15, sm: 16}, color: 'text.disabled', flexShrink: 0}} />
                            <Typography sx={{fontSize: {xs: '0.78rem', sm: '0.86rem'}, color: 'text.secondary', lineHeight: 1.3}}>
                                {formatDateDayMonthYear(reservation.date)}
                            </Typography>
                        </Box>
                        <Box sx={{display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 1, minWidth: 0}}>
                            <PeopleOutlined sx={{fontSize: {xs: 15, sm: 16}, color: 'text.disabled', flexShrink: 0}} />
                            <Typography sx={{fontSize: {xs: '0.78rem', sm: '0.86rem'}, color: 'text.secondary', lineHeight: 1.3}}>
                                {`${reservation.guestsCount} ${reservation.guestsCount === 1 ? 'guest' : 'guests'}`}
                            </Typography>
                        </Box>
                    </Box>
                )}

                {/* Right: Chevron top-right, Status bottom-right */}
                <Box data-testid='table-card-status-rail' sx={{display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'flex-end', gridColumn: 3, gridRow: '1 / span 2', minWidth: 0, alignSelf: 'stretch'}}>
                    <ChevronRight sx={{color: 'text.disabled', fontSize: 20}} />
                    <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1.25, py: 0.4, borderRadius: 1.5, bgcolor: statusInfo.bgColor}}>
                        <Box sx={{width: 6, height: 6, borderRadius: '50%', bgcolor: statusInfo.dotColor, flexShrink: 0}} />
                        <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', letterSpacing: '0.3px', color: statusInfo.color, lineHeight: 1}}>
                            {statusInfo.label}
                        </Typography>
                    </Box>
                </Box>
            </Box>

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
        </Box>
    );
}

export default TableCard;
