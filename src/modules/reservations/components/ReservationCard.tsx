import React, {useState} from 'react';
import {
    Box,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    Typography,
} from '@mui/material';
import {DeleteOutlined, EditOutlined, MoreVert} from '@mui/icons-material';

import type {ReservationDisplayData} from '@modules/reservations/types';
import {STATUS_STYLE, TAG_COLORS, TAG_BG_COLORS} from '@modules/reservations/types';

interface ReservationCardProps {
    reservation: ReservationDisplayData;
    onClick: () => void;
    onEdit?: (id: string) => void;
    onDelete?: (id: string) => void;
}

function ReservationCard({
    reservation,
    onClick,
    onEdit,
    onDelete,
}: ReservationCardProps): React.JSX.Element {
    // ── Action menu state ──
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);

    function handleMenuOpen(event: React.MouseEvent<HTMLElement>): void {
        event.stopPropagation();
        setMenuAnchor(event.currentTarget);
    }

    const statusKey = reservation.status as keyof typeof STATUS_STYLE;
    const statusStyle = STATUS_STYLE[statusKey] ?? STATUS_STYLE.pending;
    const statusHex = statusStyle.dot;
    const tagColor = reservation.tag ? (TAG_COLORS[reservation.tag] || '#9E9E9E') : undefined;
    const tagBg = reservation.tag ? (TAG_BG_COLORS[reservation.tag] || 'rgba(158, 158, 158, 0.10)') : undefined;

    return (
        <Box sx={{position: 'relative'}}>
            <Box
                onClick={onClick}
                sx={(theme) => ({
                    display: 'flex',
                    flexDirection: 'column',
                    background: `linear-gradient(135deg, ${theme.palette.backgroundSurface}, ${statusHex}06)`,
                    border: `1px solid ${statusHex}44`,
                    borderRadius: '20px',
                    padding: '20px',
                    gap: '16px',
                    cursor: 'pointer',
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
                        transform: 'translateY(-2px)',
                        boxShadow: `0 1px 2px ${statusHex}10, 0 12px 32px ${statusHex}18, 0 0 0 1px ${statusHex}55`,
                        borderColor: statusHex,
                    },
                    '&:active': {
                        backgroundColor: 'transparent',
                    },
                })}
            >
                {/* Top row: Time + Guest details | MoreVert */}
                <Box sx={{display: 'flex', flexDirection: 'row', gap: '16px', alignItems: 'flex-start'}}>
                    {/* Left: Time block */}
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '58px',
                            minWidth: '58px',
                            height: '48px',
                            borderRadius: '12px',
                            backgroundColor: `${statusHex}14`,
                            flexShrink: 0,
                        }}
                    >
                        <Typography
                            sx={{
                                fontSize: '15px',
                                fontWeight: 700,
                                lineHeight: '20px',
                                color: statusHex,
                            }}
                        >
                            {reservation.time}
                        </Typography>
                    </Box>

                    {/* Center: Guest info */}
                    <Box sx={{display: 'flex', flexDirection: 'column', flex: 1, gap: '4px', minWidth: 0}}>
                        {/* Guest name */}
                        <Typography
                            sx={{
                                fontSize: {xs: '16px', md: '15px'},
                                fontWeight: 700,
                                lineHeight: '22px',
                                color: 'text.primary',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}
                        >
                            {reservation.guestName}
                        </Typography>

                        {/* Party size */}
                        <Typography
                            sx={{
                                fontSize: '13px',
                                fontWeight: 400,
                                lineHeight: '18px',
                                color: 'text.secondary',
                            }}
                        >
                            {reservation.partySize} Guest{reservation.partySize !== 1 ? 's' : ''}
                        </Typography>
                        {reservation.bookingType === 'service' && (
                            <Typography variant='caption' color='text.secondary'>{reservation.date} · {reservation.tableLabel}</Typography>
                        )}

                        {/* Tag chip */}
                        {reservation.tag && (
                            <Box sx={{mt: '2px'}}>
                                <Chip
                                    label={reservation.tag}
                                    size='small'
                                    sx={{
                                        height: '20px',
                                        fontSize: '11px',
                                        fontWeight: 600,
                                        textTransform: 'uppercase',
                                        color: tagColor,
                                        bgcolor: tagBg,
                                        border: `1px solid ${tagColor}44`,
                                        borderRadius: '6px',
                                        '& .MuiChip-label': {px: '6px'},
                                    }}
                                />
                            </Box>
                        )}


                    </Box>

                    {/* MoreVert — top right. The menu holds nothing but the write
                        actions, so with neither callback supplied it would open
                        empty — a dead affordance. The page withholds the callbacks
                        without the reservations bit. */}
                    {(onEdit || onDelete) && (
                        <Box sx={{flexShrink: 0}}>
                            <IconButton
                                size='small'
                                onClick={handleMenuOpen}
                                onMouseDown={(e: React.MouseEvent) => e.stopPropagation()}
                                sx={(t) => ({
                                    color: t.palette.text.secondary,
                                    padding: '4px',
                                    '&:hover': {
                                        backgroundColor: `${statusHex}14`,
                                    },
                                })}
                                aria-label={`Actions for ${reservation.guestName}`}
                            >
                                <MoreVert sx={{fontSize: '20px'}} />
                            </IconButton>
                        </Box>
                    )}
                </Box>

                {/* Status pill — bottom right */}
                <Box sx={{display: 'flex', flexDirection: 'row', justifyContent: 'flex-end'}}>
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            padding: '3px 10px',
                            borderRadius: '20px',
                            backgroundColor: statusStyle.bg,
                            border: `1px solid ${statusHex}33`,
                        }}
                    >
                        <Box
                            sx={{
                                width: '6px',
                                height: '6px',
                                borderRadius: '50%',
                                backgroundColor: statusHex,
                                mr: '5px',
                                flexShrink: 0,
                                mt: '1px',
                            }}
                        />
                        <Typography
                            sx={{
                                fontSize: '10px',
                                fontWeight: 700,
                                lineHeight: '14px',
                                color: statusHex,
                                letterSpacing: '0.3px',
                                textTransform: 'uppercase',
                            }}
                        >
                            {statusStyle.label}
                        </Typography>
                    </Box>
                </Box>
            </Box>

            {/* ── Action Menu ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={() => setMenuAnchor(null)}
                onClick={(e) => e.stopPropagation()}
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
                sx={{'& .MuiPaper-root': {borderRadius: '12px'}}}
            >
                {onEdit && (
                    <MenuItem onClick={(e) => { e.stopPropagation(); setMenuAnchor(null); onEdit(reservation.id); }}>
                        <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                )}
                {onDelete && (
                    <MenuItem onClick={(e) => { e.stopPropagation(); setMenuAnchor(null); onDelete(reservation.id); }}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                        Delete
                    </MenuItem>
                )}
            </Menu>
        </Box>
    );
}

export default ReservationCard;
