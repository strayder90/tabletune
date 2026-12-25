import {alpha, Box, Button, LinearProgress, Stack, Typography} from '@mui/material';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import EventSeatOutlined from '@mui/icons-material/EventSeatOutlined';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import HourglassEmptyRounded from '@mui/icons-material/HourglassEmptyRounded';
import InsightsRounded from '@mui/icons-material/InsightsRounded';
import LocalFireDepartmentOutlined from '@mui/icons-material/LocalFireDepartmentOutlined';
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';

import DetailRow from '@modules/app/components/DetailRow';
import DetailSection from '@modules/app/components/DetailSection';
import DetailsDialog from '@modules/app/components/DetailsDialog';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import StatusPill from '@modules/app/components/StatusPill';
import {detailCloseButtonSx} from '@modules/reservations/styles/reservationDetails.styles';
import {getGuestOverview} from '@modules/reservations/schedule/utils/guestOverview';
import {formatScheduleTime} from '@modules/reservations/schedule/utils/scheduleLayout';
import {TAG_COLORS} from '@modules/reservations/types';
import {STATUS_DISABLED} from '@utils/mui/colorTokens';
import type {GuestProfile, ScheduleReservation} from '@/types/firestore';

interface ScheduleGuestsDialogProps {
    dateLabel: string;
    reservations: ScheduleReservation[];
    guests: GuestProfile[];
    timeZone: string;
    now: number;
    onClose: () => void;
}

const guestsText = (count: number) => `${count} ${count === 1 ? 'guest' : 'guests'}`;

function CountTile({label, value, color}: {label: string; value: number; color: string}) {
    return (
        <Box sx={{flex: 1, minWidth: 0, py: 1.25, textAlign: 'center', borderRadius: '14px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground'}}>
            <Typography sx={{fontSize: '1.6rem', fontWeight: 700, lineHeight: 1.2, color}}>{value}</Typography>
            <Typography variant='caption' sx={{color: 'text.secondary'}}>{label}</Typography>
        </Box>
    );
}

function ArrivalsChart({hours}: {hours: {label: string; guests: number}[]}) {
    const most = Math.max(...hours.map((hour) => hour.guests));

    return (
        <Stack
            direction='row'
            role='img'
            aria-label={hours.map((hour) => `${hour.label}: ${guestsText(hour.guests)}`).join(', ')}
            sx={{gap: 0.75, height: 132, pt: 0.5, pb: 0.5, overflowX: 'auto'}}
        >
            {hours.map(({label, guests}) => (
                <Stack key={label} sx={{flex: '1 0 34px', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5}}>
                    <Typography variant='caption' sx={{fontWeight: 700, lineHeight: 1}}>{guests}</Typography>
                    <Box sx={({palette}) => ({
                        width: '100%', maxWidth: 40, height: `${guests / most * 70}%`, borderRadius: '6px 6px 2px 2px',
                        bgcolor: guests === most ? 'primary.main' : alpha(palette.primary.main, 0.45),
                    })} />
                    <Typography variant='caption' sx={{color: 'textMuted', lineHeight: 1.2}}>{label}</Typography>
                </Stack>
            ))}
        </Stack>
    );
}

/** The day's guests at a glance: who has come, when the rest arrive and what to prepare for. */
function ScheduleGuestsDialog({dateLabel, reservations, guests, timeZone, now, onClose}: ScheduleGuestsDialogProps) {
    const overview = getGuestOverview(reservations, guests, timeZone, now);
    const {total, checkedIn, expected, waitList, withoutTable, average, hours, busiest, next, largest, tags} = overview;

    return (
        <DetailsDialog
            open
            title='Total Guests'
            detail={dateLabel}
            closeLabel='Close guests'
            onClose={onClose}
            actions={<Button onClick={onClose} variant='outlined' size='small' sx={{...detailCloseButtonSx, px: 3}}>Close</Button>}
        >
            {total === 0 ? (
                <Box sx={{py: 4}}>
                    <EmptyListMessage
                        icon={<GroupsRounded sx={{fontSize: 48, color: 'textMuted'}} />}
                        title='No guests yet'
                        description='Guests show up here as soon as this day has a reservation.'
                    />
                </Box>
            ) : (
                <>
                    <Stack direction='row' spacing={1}>
                        <CountTile label='Total' value={total} color='primary.main' />
                        <CountTile label='Checked in' value={checkedIn} color='success.main' />
                        <CountTile label='Still to come' value={expected} color='warning.main' />
                    </Stack>
                    <Box sx={{px: 0.5, pb: 0.5}}>
                        <LinearProgress
                            variant='determinate'
                            color='success'
                            value={checkedIn / total * 100}
                            aria-label='Guests checked in'
                            sx={{height: 8, borderRadius: 4, bgcolor: 'glassBorder'}}
                        />
                        <Typography variant='caption' sx={{display: 'block', mt: 0.5, color: 'textMuted'}}>
                            {`${Math.round(checkedIn / total * 100)}% of guests are checked in`}
                        </Typography>
                    </Box>
                    {hours.length > 0 && (
                        <DetailSection title='Arrivals by hour' Icon={BarChartRounded}>
                            <ArrivalsChart hours={hours} />
                        </DetailSection>
                    )}
                    <DetailSection divided title='Good to know' Icon={InsightsRounded}>
                        {next && (
                            <DetailRow label='Next arrival' Icon={ScheduleRounded}>
                                {`${formatScheduleTime(next.startsAt, timeZone)} · ${next.guestName} · ${guestsText(next.guestsCount)}`}
                            </DetailRow>
                        )}
                        {busiest && (
                            <DetailRow label='Busiest hour' Icon={LocalFireDepartmentOutlined}>{`${busiest.label} · ${guestsText(busiest.guests)}`}</DetailRow>
                        )}
                        {largest && (
                            <DetailRow label='Largest party' Icon={TableRestaurantOutlined}>{`${largest.guestName} · ${guestsText(largest.guestsCount)}`}</DetailRow>
                        )}
                        <DetailRow label='Average party' Icon={PersonOutlined}>{`${average.toFixed(1)} guests`}</DetailRow>
                        {waitList > 0 && <DetailRow label='Wait list' Icon={HourglassEmptyRounded}>{guestsText(waitList)}</DetailRow>}
                        {withoutTable > 0 && (
                            <DetailRow label='Without a table' Icon={EventSeatOutlined} iconColor='warning.main'>
                                <Box component='span' sx={{color: 'warning.main', fontWeight: 600}}>{guestsText(withoutTable)}</Box>
                            </DetailRow>
                        )}
                    </DetailSection>
                    {tags.length > 0 && (
                        <DetailSection title='Reservation tags' Icon={LocalOfferOutlined}>
                            <Stack direction='row' useFlexGap spacing={1} sx={{flexWrap: 'wrap', py: 0.5}}>
                                {tags.map(({tag, count}) => (
                                    <StatusPill key={tag} dot={false} label={count > 1 ? `${tag} × ${count}` : tag} color={TAG_COLORS[tag] ?? STATUS_DISABLED} />
                                ))}
                            </Stack>
                        </DetailSection>
                    )}
                </>
            )}
        </DetailsDialog>
    );
}

export default ScheduleGuestsDialog;
