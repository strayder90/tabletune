import React, {useState} from 'react';
import {Box, IconButton, Menu, MenuItem, Typography} from '@mui/material';
import CalendarTodayRoundedIcon from '@mui/icons-material/CalendarTodayRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import {DeleteOutlined, EditOutlined, StarBorder} from '@mui/icons-material';

import {GOLD_ACCENT} from '@utils/mui/colorTokens';
import Can from '@modules/authorization/components/Can';
import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import type {EventCardProps, EventAccentColor} from '@modules/events/types';
import {
    accentColorValues,
    statusBackgroundColors,
    statusColors,
    statusDisplayLabels,
} from '@modules/events/utils/eventsData';

function getAccentBackground(accent: EventAccentColor): string {
    const hex = accentColorValues[accent];

    return `${hex}1A`; // ~10% opacity
}

function EventCard({event, onClick, onEdit, onSetActive, onDelete}: EventCardProps): React.JSX.Element {
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    // Read-only roles get no overflow affordance rather than a menu whose every
    // entry would be denied. The card itself stays a read affordance.
    const {can} = usePermissionGate();
    const canUpdate = can('events', PermissionAction.UPDATE);
    const canDelete = can('events', PermissionAction.DELETE);
    const showMenu = canUpdate || canDelete;

    const today = new Date().toISOString().split('T')[0];
    const isPastEvent = event.dateIso < today;
    const isOverdueActive = event.isActive && isPastEvent;

    const statusHex = statusColors[event.status];
    const categoryLabel = event.categoryLabel || '';
    const statusLabel = statusDisplayLabels[event.status];
    const statusColor = statusColors[event.status];
    const statusBg = statusBackgroundColors[event.status];
    const accentHex = accentColorValues[event.date.accent];
    const accentBg = getAccentBackground(event.date.accent);

    function handleMenuOpen(e: React.MouseEvent<HTMLElement>): void {
        e.stopPropagation();
        setMenuAnchor(e.currentTarget);
    }

    function handleCardClick(): void {
        onClick?.();
    }

    return (
        <Box
            onClick={handleCardClick}
            sx={(theme) => ({
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'stretch',
                background: `linear-gradient(135deg, ${theme.palette.backgroundSurface}, ${statusHex}06)`,
                border: `1px solid ${statusHex}44`,
                borderRadius: '20px',
                padding: '20px',
                gap: '20px',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
                WebkitTapHighlightColor: 'transparent',
                boxShadow: `0 1px 2px ${statusHex}10, 0 8px 24px ${statusHex}12, 0 0 0 1px ${statusHex}08`,
                position: 'relative',
                overflow: 'hidden',
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: '4px',
                    background: `linear-gradient(180deg, ${statusHex}, ${statusHex}cc)`,
                    borderTopLeftRadius: '20px',
                    borderBottomLeftRadius: '20px',
                },
                '&:hover': {
                    transform: onClick ? 'translateY(-2px)' : 'none',
                    boxShadow: onClick
                        ? `0 1px 2px ${statusHex}10, 0 12px 32px ${statusHex}18, 0 0 0 1px ${statusHex}55`
                        : `0 1px 2px ${statusHex}10, 0 8px 24px ${statusHex}12, 0 0 0 1px ${statusHex}08`,
                    borderColor: onClick ? statusHex : `${statusHex}44`,
                },
                '&:active': {
                    backgroundColor: 'transparent',
                },
            })}
        >
            {/* Top row: Date + Center + MoreVert */}
            <Box sx={{display: 'flex', flexDirection: 'row', alignItems: 'stretch', gap: '20px'}}>
            {/* Date Block */}
            <Box
                data-testid='event-date-block'
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '70px',
                    height: '70px',
                    minWidth: '70px',
                    borderRadius: '14px',
                    backgroundColor: isOverdueActive ? 'rgba(239, 68, 68, 0.14)' : accentBg,
                    flexShrink: 0,
                    ...(isOverdueActive && {
                        border: '1px solid rgba(239, 68, 68, 0.45)',
                        boxShadow: '0 0 14px rgba(239, 68, 68, 0.45), 0 0 4px rgba(239, 68, 68, 0.55)',
                    }),
                }}
            >
                <Typography
                    sx={{
                        fontSize: '10px',
                        fontWeight: 700,
                        lineHeight: '14px',
                        letterSpacing: '0.5px',
                        color: isOverdueActive ? '#EF4444' : accentHex,
                        textTransform: 'uppercase',
                    }}
                >
                    {event.date.month}
                </Typography>
                <Typography
                    sx={{
                        fontSize: '22px',
                        fontWeight: 700,
                        lineHeight: '28px',
                        color: isOverdueActive ? '#EF4444' : accentHex,
                    }}
                >
                    {event.date.day}
                </Typography>
            </Box>

            {/* Center Information */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    flex: 1,
                    gap: '10px',
                    minWidth: 0,
                }}
            >
                {/* Title — bigger on mobile, smaller on desktop so full title visible */}
                <Typography
                    sx={(theme) => ({
                        fontSize: {xs: '18px', md: '15px'},
                        fontWeight: 700,
                        lineHeight: {xs: '24px', md: '20px'},
                        color: theme.palette.text.primary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                    })}
                >
                    {event.name}
                </Typography>

                {/* Metadata row — always stacked: date above time */}
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        alignItems: 'flex-start',
                    }}
                >
                    <Box sx={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                        <CalendarTodayRoundedIcon
                            sx={(theme) => ({fontSize: '16px', color: theme.palette.textMuted})}
                        />
                        <Typography
                            sx={(theme) => ({
                                fontSize: '14px',
                                fontWeight: 400,
                                color: theme.palette.textMuted,
                                whiteSpace: 'nowrap',
                            })}
                        >
                            {event.dateTime}
                        </Typography>
                    </Box>

                    <Box sx={{display: 'flex', alignItems: 'center', gap: '6px'}}>
                        <AccessTimeRoundedIcon
                            sx={(theme) => ({fontSize: '16px', color: theme.palette.textMuted})}
                        />
                        <Typography
                            sx={(theme) => ({
                                fontSize: '14px',
                                fontWeight: 400,
                                color: theme.palette.textMuted,
                                whiteSpace: 'nowrap',
                            })}
                        >
                            {event.startTime}
                        </Typography>
                    </Box>

                    {event.isActive && (
                        <Box
                            sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(76, 175, 80, 0.12)',
                                border: '1px solid rgba(76, 175, 80, 0.25)',
                                mt: '2px',
                            }}
                        >
                            <Box
                                sx={{
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    backgroundColor: '#4CAF50',
                                    mr: '5px',
                                    flexShrink: 0,
                                }}
                            />
                            <Typography
                                sx={{
                                    fontSize: '10px',
                                    fontWeight: 700,
                                    lineHeight: '14px',
                                    color: '#4CAF50',
                                    letterSpacing: '0.3px',
                                    textTransform: 'uppercase',
                                }}
                            >
                                Active
                            </Typography>
                        </Box>
                    )}
                </Box>
            </Box>

            {/* Overflow menu — top right */}
            {showMenu && (
                <IconButton
                    size='small'
                    onClick={handleMenuOpen}
                    onMouseDown={(e) => e.stopPropagation()}
                    sx={(theme) => ({
                        color: theme.palette.textMuted,
                        padding: '4px',
                        alignSelf: 'flex-start',
                        '&:hover': {
                            backgroundColor: theme.palette.backgroundSurfaceLight,
                        },
                    })}
                    aria-label='Event options'
                >
                    <MoreVertRoundedIcon sx={{fontSize: '20px'}} />
                </IconButton>
            )}

            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={() => setMenuAnchor(null)}
                onClick={(e) => e.stopPropagation()}
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
                sx={{'& .MuiPaper-root': {borderRadius: '12px'}}}
            >
                <Can resource='events' action={PermissionAction.UPDATE}>
                    <MenuItem onClick={(e) => {
                        e.stopPropagation();
                        setMenuAnchor(null);
                        onEdit?.();
                    }}>
                        <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                    {event.isActive ? (
                        <MenuItem onClick={(e) => {
                            e.stopPropagation();
                            setMenuAnchor(null);
                            onSetActive?.();
                        }}>
                            <StarBorder sx={{fontSize: 18, mr: 1.5, color: GOLD_ACCENT}} />
                            Deactivate
                        </MenuItem>
                    ) : !isPastEvent ? (
                        <MenuItem onClick={(e) => {
                            e.stopPropagation();
                            setMenuAnchor(null);
                            onSetActive?.();
                        }}>
                            <StarBorder sx={{fontSize: 18, mr: 1.5, color: GOLD_ACCENT}} />
                            Activate
                        </MenuItem>
                    ) : null}
                </Can>
                <Can resource='events' action={PermissionAction.DELETE}>
                    <Box sx={{borderTop: 1, borderColor: 'divider', my: 0.5}} />
                    <MenuItem onClick={(e) => {
                        e.stopPropagation();
                        setMenuAnchor(null);
                        onDelete?.();
                    }}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                        Delete
                    </MenuItem>
                </Can>
            </Menu>
        </Box>

        {/* Bottom section — two rows */}
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                pt: '12px',
                borderTop: (theme) => `1px solid ${theme.palette.divider}`,
            }}
        >
            {/* Row 1: category chip (left) + guest count (right) */}
            <Box sx={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                <Box sx={{display: 'flex', flexDirection: 'column', gap: '4px', flex: '1 1 auto', minWidth: 0, alignItems: 'flex-start'}}>
                    {/* Category chip — purple style */}
                    {categoryLabel && (
                        <Box
                            sx={{
                                display: 'inline-flex',
                                padding: '3px 10px',
                                borderRadius: '20px',
                                backgroundColor: 'rgba(139, 92, 246, 0.12)',
                                border: '1px solid rgba(139, 92, 246, 0.25)',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    lineHeight: '16px',
                                    color: 'secondary.main',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {categoryLabel}
                            </Typography>
                        </Box>
                    )}
                </Box>

                {/* Guest count — right (bigger) */}
                <Box sx={{display: 'flex', alignItems: 'baseline', gap: '2px', ml: 'auto', flexShrink: 0}}>
                    <Typography
                        sx={(theme) => ({
                            fontSize: '17px',
                            fontWeight: 700,
                            lineHeight: '22px',
                            color: theme.palette.text.primary,
                        })}
                    >
                        {event.guestsConfirmed}
                    </Typography>
                    <Typography
                        sx={(theme) => ({
                            fontSize: '13px',
                            fontWeight: 500,
                            lineHeight: '18px',
                            color: theme.palette.textMuted,
                        })}
                    >
                        / {event.guestsTotal}
                    </Typography>
                    <Typography
                        sx={(theme) => ({
                            fontSize: '12px',
                            fontWeight: 400,
                            lineHeight: '18px',
                            color: theme.palette.textMuted,
                            ml: '2px',
                        })}
                    >
                        guests
                    </Typography>
                </Box>
            </Box>

            {/* Row 2: floor map chip (left) + status (right) */}
            <Box sx={{display: 'flex', alignItems: 'center', gap: '12px'}}>
                {/* Floor map name chip — blue accent */}
                <Box sx={{display: 'flex', alignItems: 'flex-start'}}>
                    {event.floorMapName && (
                        <Box
                            sx={{
                                display: 'inline-flex',
                                padding: '3px 10px',
                                borderRadius: '20px',
                                backgroundColor: 'rgba(91, 140, 255, 0.1)',
                                border: '1px solid rgba(91, 140, 255, 0.2)',
                            }}
                        >
                            <Typography
                                sx={{
                                    fontSize: '11px',
                                    fontWeight: 500,
                                    lineHeight: '16px',
                                    color: 'primary.main',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                {event.floorMapName}
                            </Typography>
                        </Box>
                    )}
                </Box>

                {/* Status — right */}
                <Box sx={{display: 'flex', flexShrink: 0, ml: 'auto'}}>
                    <Box
                        sx={{
                            display: 'inline-flex',
                            padding: '3px 10px',
                            borderRadius: '20px',
                            backgroundColor: statusBg,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '11px',
                                fontWeight: 600,
                                lineHeight: '16px',
                                color: statusColor,
                            }}
                        >
                            {statusLabel}
                        </Typography>
                    </Box>
                </Box>
            </Box>
        </Box>
    </Box>
    );
}



export default EventCard;
