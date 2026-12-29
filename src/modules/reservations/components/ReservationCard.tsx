import {memo} from 'react';
import {Box, MenuItem, Stack, Typography} from '@mui/material';
import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import GroupRounded from '@mui/icons-material/GroupRounded';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';

import CardFrame from '@modules/app/components/CardFrame';
import CardMenu from '@modules/app/components/CardMenu';
import CardMeta from '@modules/app/components/CardMeta';
import DetailRow from '@modules/app/components/DetailRow';
import ReservationStatusPill from '@modules/reservations/components/ReservationStatusPill';
import ReservationTagChip from '@modules/reservations/components/ReservationTagChip';
import {reservationStatusStyle} from '@modules/reservations/types';
import type {ReservationDisplayData} from '@modules/reservations/types';

interface ReservationCardProps {
    reservation: ReservationDisplayData;
    onOpen: (id: string) => void;
    onEdit?: (id: string) => void;
    onDelete?: (id: string) => void;
}

function ReservationCard({reservation, onOpen, onEdit, onDelete}: ReservationCardProps): React.JSX.Element {
    const {guestName, partySize, status, tag} = reservation;
    // Same wording as the status cards above the list, which count a restaurant booking as Pending.
    const statusColor = reservationStatusStyle(status).dot;
    // The menu holds only the write actions, so without them it would open empty.
    const hasMenu = Boolean(onEdit || onDelete);

    return (
        <CardFrame accentColor={statusColor} onClick={() => onOpen(reservation.id)} testId='reservation-card'>
            <Stack direction='row' spacing={1.75} sx={{alignItems: 'center'}}>
                <Stack
                    spacing={0.25}
                    sx={{
                        alignItems: 'center', justifyContent: 'center', flexShrink: 0, width: 68, height: 68,
                        borderRadius: '14px', border: 1, borderColor: 'glassBorder', bgcolor: 'glassBackground',
                    }}
                >
                    <AccessTimeRounded sx={{fontSize: 18, color: statusColor}} />
                    <Typography sx={{fontSize: '1.1rem', fontWeight: 700, lineHeight: 1.2, color: 'text.primary'}}>{reservation.time}</Typography>
                </Stack>

                <Stack spacing={0.5} sx={{flex: 1, minWidth: 0}}>
                    <Typography
                        noWrap
                        title={guestName}
                        sx={{fontSize: '1.2rem', fontWeight: 700, color: 'text.primary', pr: hasMenu ? 5.5 : 0}}
                    >
                        {guestName}
                    </Typography>
                    <CardMeta Icon={CalendarTodayRounded}>{reservation.date}</CardMeta>
                    {reservation.bookingType === 'service' && reservation.tableId && (
                        <CardMeta Icon={TableRestaurantOutlined}>{reservation.tableLabel}</CardMeta>
                    )}
                </Stack>

                {hasMenu && (
                    <Box sx={{position: 'absolute', top: 12, right: 12}}>
                        <CardMenu label={`Actions for ${guestName}`}>
                            {onEdit && (
                                <MenuItem onClick={() => onEdit(reservation.id)}>
                                    <EditOutlined sx={{fontSize: 18, mr: 1.5, color: 'primary.main'}} />
                                    Edit
                                </MenuItem>
                            )}
                            {onDelete && (
                                <MenuItem onClick={() => onDelete(reservation.id)}>
                                    <DeleteOutlined sx={{fontSize: 18, mr: 1.5, color: 'error.main'}} />
                                    Delete
                                </MenuItem>
                            )}
                        </CardMenu>
                    </Box>
                )}
            </Stack>

            <Box sx={{py: 0.75, borderTop: 1, borderBottom: 1, borderColor: 'divider'}}>
                <DetailRow label='Tag' Icon={LocalOfferOutlined} iconColor='text.secondary'>
                    {tag ? <ReservationTagChip tag={tag} /> : <Box component='span' sx={{color: 'textMuted'}}>None</Box>}
                </DetailRow>
                <DetailRow label='Reserved by' Icon={PersonOutlined} iconColor='text.secondary'>
                    <Box component='span' sx={{fontWeight: 600}}>{reservation.creatorName}</Box>
                </DetailRow>
            </Box>

            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', gap: 1}}>
                <CardMeta Icon={GroupRounded}>{`${partySize} Guest${partySize !== 1 ? 's' : ''}`}</CardMeta>
                <ReservationStatusPill status={status} />
            </Stack>
        </CardFrame>
    );
}

// Live changes and dialogs draw the page again many times an evening, nearly always with the same bookings.
export default memo(ReservationCard);
