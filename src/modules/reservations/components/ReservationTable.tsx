import React, {useState} from 'react';
import {
    Box,
    Chip,
    IconButton,
    Menu,
    MenuItem,
    TableCell,
    TableRow,
    Typography,
} from '@mui/material';
import {CalendarMonthOutlined, DeleteOutlined, EditOutlined, MoreVert} from '@mui/icons-material';

import DataTable, {CenteredHeaderCell} from '@modules/app/components/DataTable';
import type {ReservationDisplayData} from '@modules/reservations/types';
import {STATUS_STYLE, TAG_COLORS, TAG_BG_COLORS} from '@modules/reservations/types';
import {formatDateTime} from '@utils/date-utils';

interface ReservationTableProps {
    reservations: ReservationDisplayData[];
    showServiceDetails?: boolean;
    onSelect: (id: string) => void;
    onEdit?: (id: string) => void;
    onDelete?: (id: string) => void;
}

function ReservationTable({
    reservations,
    showServiceDetails = false,
    onSelect,
    onEdit,
    onDelete,
}: ReservationTableProps): React.JSX.Element {
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const [menuReservationId, setMenuReservationId] = useState<string | null>(null);

    function handleMenuOpen(event: React.MouseEvent<HTMLElement>, id: string): void {
        event.stopPropagation();
        setMenuAnchor(event.currentTarget);
        setMenuReservationId(id);
    }

    function handleMenuClose(): void {
        setMenuAnchor(null);
    }

    function handleMenuAction(action: (id: string) => void): void {
        if (menuReservationId) action(menuReservationId);
        handleMenuClose();
    }

    return (
        <>
            <DataTable header={(
                <>
                    {['Name', ...(showServiceDetails ? ['Date', 'Table'] : []), 'Time', 'People', 'Tag', 'Special request', 'Creator', 'Created At', 'Status', 'Actions'].map(
                        (label) => <CenteredHeaderCell key={label}>{label}</CenteredHeaderCell>
                    )}
                </>
            )}>
                {reservations.map((r, index) => {
                    const tagColor = r.tag ? (TAG_COLORS[r.tag] || '#9E9E9E') : '#9E9E9E';
                    const tagBg = r.tag ? (TAG_BG_COLORS[r.tag] || 'rgba(158, 158, 158, 0.10)') : 'rgba(158, 158, 158, 0.10)';
                    const statusStyle = STATUS_STYLE[r.status] ?? STATUS_STYLE.pending;

                    return (
                        <TableRow
                            key={r.id}
                            hover
                            onClick={() => onSelect(r.id)}
                            sx={{
                                cursor: 'pointer',
                                borderColor: 'rgba(255, 255, 255, 0.04)',
                                borderBottom: index < reservations.length - 1 ? '1px solid' : 'none',
                            }}
                        >
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography
                                    variant='body2'
                                    sx={{fontWeight: 600, color: 'text.primary'}}
                                >
                                    {r.guestName}
                                </Typography>
                            </TableCell>
                            {showServiceDetails && <>
                                <TableCell sx={{textAlign: 'center'}}>{r.date}</TableCell>
                                <TableCell sx={{textAlign: 'center'}}>{r.tableLabel}</TableCell>
                            </>}
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography
                                    variant='body2'
                                    sx={{
                                        fontWeight: 600,
                                        color: 'text.secondary',
                                        fontSize: '0.85rem',
                                    }}
                                >
                                    {r.time && r.time !== '—' ? r.time : '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography
                                    variant='body2'
                                    sx={{color: 'text.secondary'}}
                                >
                                    {r.partySize}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                {r.tag ? (
                                    <Chip
                                        label={r.tag}
                                        size='small'
                                        sx={{
                                            height: 22,
                                            fontSize: '0.65rem',
                                            fontWeight: 600,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.3px',
                                            bgcolor: tagBg,
                                            color: tagColor,
                                            '& .MuiChip-label': {
                                                px: 1,
                                            },
                                        }}
                                    />
                                ) : (
                                    <Typography
                                        variant='body2'
                                        sx={{color: 'text.disabled', fontSize: '0.85rem'}}
                                    >
                                        —
                                    </Typography>
                                )}
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography
                                    variant='body2'
                                    sx={{
                                        color: r.notes ? 'success.main' : 'text.disabled',
                                        fontSize: '1rem',
                                        fontWeight: 600,
                                    }}
                                >
                                    {r.notes ? '✓' : '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Typography
                                    variant='body2'
                                    sx={{color: 'text.secondary', fontSize: '0.8rem'}}
                                >
                                    {r.creatorName || '—'}
                                </Typography>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5}}>
                                    <CalendarMonthOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                                    <Typography
                                        variant='body2'
                                        sx={{color: 'text.disabled', fontSize: '0.8rem', whiteSpace: 'nowrap'}}
                                    >
                                        {formatDateTime(r.createdAt)}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}}>
                                <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.25, borderRadius: 1, bgcolor: statusStyle.bg}}>
                                    <Box sx={{width: 6, height: 6, borderRadius: '50%', bgcolor: statusStyle.dot, flexShrink: 0}} />
                                    <Typography variant='caption' sx={{fontWeight: 600, fontSize: '0.65rem', color: statusStyle.dot, textTransform: 'uppercase', lineHeight: 1.5}}>
                                        {statusStyle.label}
                                    </Typography>
                                </Box>
                            </TableCell>
                            <TableCell sx={{textAlign: 'center'}} onClick={(e) => e.stopPropagation()}>
                                {/*
                                  The menu holds nothing but the write actions, so
                                  with neither callback supplied it would open
                                  empty — a dead affordance. The page withholds
                                  the callbacks without the reservations bit.
                                */}
                                {(onEdit || onDelete) && (
                                    <IconButton size='small' aria-label={`Actions for ${r.guestName}`} onClick={(e) => handleMenuOpen(e, r.id)}>
                                        <MoreVert sx={{fontSize: 18}} />
                                    </IconButton>
                                )}
                            </TableCell>
                        </TableRow>
                    );
                })}
            </DataTable>

            {/* ── Action Menu ── */}
            <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={handleMenuClose}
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
        </>
    );
}

export default ReservationTable;
