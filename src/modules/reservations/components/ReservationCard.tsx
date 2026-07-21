import React, {useState} from 'react';
import {
    Box,
    Card,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    Stack,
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

    function handleMenuClose(): void {
        setMenuAnchor(null);
    }

    function handleMenuAction(action: (id: string) => void): void {
        action(reservation.id);
        handleMenuClose();
    }

    const statusKey = reservation.status as keyof typeof STATUS_STYLE;
    const statusStyle = STATUS_STYLE[statusKey] ?? STATUS_STYLE.pending;
    const tagColor = reservation.tag ? (TAG_COLORS[reservation.tag] || '#9E9E9E') : undefined;
    const tagBg = reservation.tag ? (TAG_BG_COLORS[reservation.tag] || 'rgba(158, 158, 158, 0.10)') : undefined;

    return (
        <Box sx={{position: 'relative'}}>
        <Card
            onClick={onClick}
            sx={{
                bgcolor: 'background.paper',
                border: '1px solid',
                borderColor: 'rgba(91, 140, 255, 0.15)',
                borderRadius: 2.5,
                cursor: 'pointer',
                transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
                boxShadow: '0 4px 20px rgba(91, 140, 255, 0.08)',
                position: 'relative',
                '&:hover': {
                    borderColor: 'rgba(91, 140, 255, 0.35)',
                    boxShadow: '0 6px 28px rgba(91, 140, 255, 0.18)',
                    transform: 'translateY(-1px)',
                },
                '&::before': {
                    content: '""',
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'inherit',
                    padding: '1px',
                    background:
                        'linear-gradient(135deg, rgba(91,140,255,0.12), rgba(124,92,252,0.08))',
                    WebkitMask:
                        'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                    WebkitMaskComposite: 'xor',
                    maskComposite: 'exclude',
                    pointerEvents: 'none',
                },
            }}
        >
            <Stack spacing={1.5} sx={{p: 2}}>
                {/* Row 1: Time + Details | Status badge */}
                <Stack direction='row' sx={{justifyContent: 'space-between', alignItems: 'flex-start'}}>
                    {/* Left side: Time + Guest details */}
                    <Stack direction='row' spacing={2} sx={{flex: 1, minWidth: 0}}>
                        {/* Time */}
                        <Box sx={{flexShrink: 0, textAlign: 'center', minWidth: 52}}>
                            <Typography
                                variant='body1'
                                sx={{
                                    fontWeight: 700,
                                    fontSize: '1rem',
                                    color: 'text.secondary',
                                    lineHeight: 1.2,
                                }}
                            >
                                {reservation.time}
                            </Typography>
                        </Box>

                        {/* Center details */}
                        <Box sx={{minWidth: 0}}>
                            {/* Guest name */}
                            <Typography
                                variant='body1'
                                sx={{
                                    fontWeight: 700,
                                    fontSize: '0.95rem',
                                    color: 'text.primary',
                                    mb: 0.25,
                                }}
                            >
                                {reservation.guestName}
                            </Typography>

                            {/* Party size */}
                            <Typography
                                variant='body2'
                                sx={{
                                    color: 'rgba(255,255,255,0.4)',
                                    fontSize: '0.75rem',
                                    mb: 0.75,
                                }}
                            >
                                {reservation.partySize} Guest{reservation.partySize !== 1 ? 's' : ''}
                            </Typography>

                            {/* Tag chip */}
                            {reservation.tag && (
                                <Chip
                                    label={reservation.tag}
                                    size='small'
                                    sx={{
                                        height: 20,
                                        fontSize: '0.6rem',
                                        fontWeight: 600,
                                        textTransform: 'uppercase',
                                        color: tagColor,
                                        bgcolor: tagBg,
                                        '& .MuiChip-label': {
                                            px: 0.75,
                                        },
                                    }}
                                />
                            )}
                        </Box>
                    </Stack>

                    {/* Status badge — top right */}
                    <Box
                        sx={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.6,
                            px: 1.25,
                            py: 0.4,
                            borderRadius: 1.5,
                            bgcolor: statusStyle.bg,
                            flexShrink: 0,
                        }}
                    >
                        <Box
                            sx={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                bgcolor: statusStyle.dot,
                                flexShrink: 0,
                                boxShadow: `0 0 4px ${statusStyle.dot}40`,
                            }}
                        />
                        <Typography
                            variant='caption'
                            sx={{
                                fontWeight: 600,
                                fontSize: '0.65rem',
                                letterSpacing: '0.3px',
                                color: statusStyle.dot,
                                textTransform: 'uppercase',
                                lineHeight: 1,
                            }}
                        >
                            {statusStyle.label}
                        </Typography>
                    </Box>
                </Stack>

                {/* Row 2: 3-dot menu right */}
                <Stack direction='row' sx={{justifyContent: 'flex-end'}}>
                    <IconButton
                        size='small'
                        aria-label={`Actions for ${reservation.guestName}`}
                        onClick={handleMenuOpen}
                        onMouseDown={(e: React.MouseEvent) => e.stopPropagation()}
                        sx={{color: 'text.disabled'}}
                    >
                        <MoreVert sx={{fontSize: 20}} />
                    </IconButton>
                </Stack>
            </Stack>

            </Card>

            {/* ── Action Menu (outside Card — clicks won't propagate) ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
                anchorOrigin={{vertical: 'top', horizontal: 'right'}}
                transformOrigin={{vertical: 'bottom', horizontal: 'right'}}
            >
                {onEdit && (
                    <MenuItem onClick={() => handleMenuAction(onEdit)}>
                        <EditOutlined sx={{fontSize: 18, mr: 1, color: 'primary.main'}} />
                        Edit
                    </MenuItem>
                )}
                {onDelete && (
                    <MenuItem onClick={() => handleMenuAction(onDelete)}>
                        <DeleteOutlined sx={{fontSize: 18, mr: 1, color: 'error.main'}} />
                        Delete
                    </MenuItem>
                )}
            </Menu>
        </Box>
    );
}

export default ReservationCard;
