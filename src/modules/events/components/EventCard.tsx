import React, {useState} from 'react';
import {Box, IconButton, Menu, MenuItem, Typography} from '@mui/material';
import CalendarTodayRoundedIcon from '@mui/icons-material/CalendarTodayRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import {DeleteOutlined, EditOutlined} from '@mui/icons-material';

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

function EventCard({event, onClick, onEdit, onDelete}: EventCardProps): React.JSX.Element {
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    const isConfirmed = event.status === 'confirmed';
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
                flexDirection: 'row',
                alignItems: 'stretch',
                background: isConfirmed
                    ? `linear-gradient(135deg, ${theme.palette.backgroundSurface}, ${theme.palette.primary.main}06)`
                    : theme.palette.backgroundSurface,
                border: `1px solid ${isConfirmed ? `${theme.palette.primary.main}55` : theme.palette.borderPrimary}`,
                borderRadius: '20px',
                padding: '20px',
                gap: '20px',
                cursor: onClick ? 'pointer' : 'default',
                transition: 'transform 200ms ease, box-shadow 200ms ease, border-color 200ms ease',
                WebkitTapHighlightColor: 'transparent',
                boxShadow: isConfirmed
                    ? `0 1px 2px ${theme.palette.primary.main}10, 0 8px 24px ${theme.palette.primary.main}12, 0 0 0 1px ${theme.palette.primary.main}08`
                    : theme.shadows[2],
                position: 'relative',
                overflow: 'hidden',
                '&::before': isConfirmed
                    ? {
                          content: '""',
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          bottom: 0,
                          width: '4px',
                          background: `linear-gradient(180deg, ${theme.palette.primary.main}, ${theme.palette.primary.dark})`,
                          borderTopLeftRadius: '20px',
                          borderBottomLeftRadius: '20px',
                      }
                    : {},
                '&:hover': {
                    transform: onClick ? 'translateY(-2px)' : 'none',
                    boxShadow: isConfirmed
                        ? `0 1px 2px ${theme.palette.primary.main}10, 0 12px 32px ${theme.palette.primary.main}18, 0 0 0 1px ${theme.palette.primary.main}55`
                        : onClick
                            ? theme.shadows[8]
                            : theme.shadows[2],
                    borderColor: isConfirmed
                        ? theme.palette.primary.main
                        : onClick
                            ? theme.palette.primary.main
                            : theme.palette.borderPrimary,
                },
                '&:active': {
                    backgroundColor: 'transparent',
                },
            })}
        >
            {/* Date Block */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '70px',
                    height: '70px',
                    minWidth: '70px',
                    borderRadius: '14px',
                    backgroundColor: accentBg,
                    flexShrink: 0,
                }}
            >
                <Typography
                    sx={{
                        fontSize: '10px',
                        fontWeight: 700,
                        lineHeight: '14px',
                        letterSpacing: '0.5px',
                        color: accentHex,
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
                        color: accentHex,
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
                    gap: '8px',
                    minWidth: 0,
                }}
            >
                {/* Title */}
                <Typography
                    sx={(theme) => ({
                        fontSize: {xs: '15px', md: '18px'},
                        fontWeight: 700,
                        lineHeight: {xs: '20px', md: '24px'},
                        color: theme.palette.text.primary,
                    })}
                >
                    {event.name}
                </Typography>

                {/* Metadata row — stacked on mobile, wraps on desktop */}
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: {xs: 'column', sm: 'row'},
                        flexWrap: {xs: 'nowrap', sm: 'wrap'},
                        gap: {xs: '6px', sm: '12px'},
                        alignItems: {xs: 'flex-start', sm: 'center'},
                    }}
                >
                    <Box sx={{display: 'flex', alignItems: 'center', gap: '4px'}}>
                        <CalendarTodayRoundedIcon
                            sx={(theme) => ({fontSize: '14px', color: theme.palette.textMuted})}
                        />
                        <Typography
                            sx={(theme) => ({
                                fontSize: '13px',
                                fontWeight: 400,
                                color: theme.palette.textMuted,
                                whiteSpace: 'nowrap',
                            })}
                        >
                            {event.dateTime}
                        </Typography>
                    </Box>

                    <Box sx={{display: 'flex', alignItems: 'center', gap: '4px'}}>
                        <AccessTimeRoundedIcon
                            sx={(theme) => ({fontSize: '14px', color: theme.palette.textMuted})}
                        />
                        <Typography
                            sx={(theme) => ({
                                fontSize: '13px',
                                fontWeight: 400,
                                color: theme.palette.textMuted,
                                whiteSpace: 'nowrap',
                            })}
                        >
                            {event.startTime} - {event.endTime}
                        </Typography>
                    </Box>

                    <Box sx={{display: 'flex', alignItems: 'center', gap: '4px'}}>
                        <LocationOnRoundedIcon
                            sx={(theme) => ({fontSize: '14px', color: theme.palette.textMuted})}
                        />
                        <Typography
                            sx={(theme) => ({
                                fontSize: '13px',
                                fontWeight: 400,
                                color: theme.palette.textMuted,
                                whiteSpace: 'nowrap',
                            })}
                        >
                            {event.venue}
                        </Typography>
                    </Box>
                </Box>

                {/* Category pill — shown only when categoryLabel is set */}
                {categoryLabel && (
                    <Box
                        sx={(theme) => ({
                            display: 'inline-flex',
                            alignSelf: 'flex-start',
                            padding: '3px 10px',
                            borderRadius: '20px',
                            backgroundColor: theme.palette.glassBackground,
                            border: `1px solid ${theme.palette.borderLight}`,
                        })}
                    >
                        <Typography
                            sx={(theme) => ({
                                fontSize: '11px',
                                fontWeight: 500,
                                lineHeight: '14px',
                                color: theme.palette.text.secondary,
                                whiteSpace: 'nowrap',
                            })}
                        >
                            {categoryLabel}
                        </Typography>
                    </Box>
                )}
            </Box>

            {/* Right Section */}
            <Box
                sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                    flexShrink: 0,
                }}
            >
                {/* Overflow menu */}
                <IconButton
                    size='small'
                    onClick={handleMenuOpen}
                    onMouseDown={(e) => e.stopPropagation()}
                    sx={(theme) => ({
                        color: theme.palette.textMuted,
                        padding: '4px',
                        '&:hover': {
                            backgroundColor: theme.palette.backgroundSurfaceLight,
                        },
                    })}
                    aria-label='Event options'
                >
                    <MoreVertRoundedIcon sx={{fontSize: '20px'}} />
                </IconButton>

                <Menu
                    anchorEl={menuAnchor}
                    open={Boolean(menuAnchor)}
                    onClose={() => setMenuAnchor(null)}
                    onClick={(e) => e.stopPropagation()}
                    anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                    transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
                    sx={{'& .MuiPaper-root': {borderRadius: '12px'}}}
                >
                    <MenuItem onClick={(e) => {
                        e.stopPropagation();
                        setMenuAnchor(null);
                        onEdit?.();
                    }}>
                        <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                    <MenuItem onClick={(e) => {
                        e.stopPropagation();
                        setMenuAnchor(null);
                        onDelete?.();
                    }}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                        Delete
                    </MenuItem>
                </Menu>

                {/* Guest count + Status column */}
                <Box
                    sx={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'flex-end',
                        gap: '8px',
                    }}
                >
                    {/* Guest count — compact horizontal */}
                    <Box sx={{display: 'flex', alignItems: 'baseline', gap: '2px'}}>
                        <Typography
                            sx={(theme) => ({
                                fontSize: '16px',
                                fontWeight: 700,
                                lineHeight: '20px',
                                color: theme.palette.text.primary,
                            })}
                        >
                            {event.guestsConfirmed}
                        </Typography>
                        <Typography
                            sx={(theme) => ({
                                fontSize: '12px',
                                fontWeight: 500,
                                lineHeight: '16px',
                                color: theme.palette.textMuted,
                            })}
                        >
                            / {event.guestsTotal}
                        </Typography>
                        <Typography
                            sx={(theme) => ({
                                fontSize: '11px',
                                fontWeight: 400,
                                lineHeight: '16px',
                                color: theme.palette.textMuted,
                                ml: '4px',
                            })}
                        >
                            guests
                        </Typography>
                    </Box>

                    {/* Status badge — under guest count */}
                    <Box
                        sx={{
                            display: 'inline-flex',
                            padding: '4px 12px',
                            borderRadius: '20px',
                            backgroundColor: statusBg,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '12px',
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
    );
}

export default EventCard;
