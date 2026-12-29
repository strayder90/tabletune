import {Fragment, useMemo, useState} from 'react';
import {Box, Button, Divider, Stack, Typography} from '@mui/material';
import EventBusyRounded from '@mui/icons-material/EventBusyRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';

import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import FormSection from '@modules/app/components/FormSection';
import ScheduleReservationRow from '@modules/reservations/schedule/components/ScheduleReservationRow';
import type {ScheduleTable} from '@modules/reservations/schedule/types';
import {formatScheduleTime} from '@modules/reservations/schedule/utils/scheduleLayout';
import {useGrowingList} from '@/hooks/useGrowingList';
import {buildScheduleRows, isStillExpected} from '@modules/reservations/schedule/utils/scheduleRows';
import type {BookingGuest, ScheduleReservation} from '@/types/firestore';

interface SchedulePhoneDayProps {
    date: string;
    dateLabel: string;
    /** `NaN` on any day but today. */
    now: number;
    reservations: ScheduleReservation[];
    unassignedIds: ReadonlySet<string>;
    /** Reservations found by the search; missing while nobody searches. */
    matchedIds?: ReadonlySet<string>;
    guests: BookingGuest[];
    tables: ScheduleTable[];
    timeZone: string;
    onClearSearch: () => void;
    /** Returns to the current day; missing when it is already shown. */
    onToday?: () => void;
    /** Opens a reservation; without it the rows are only for reading. */
    onOpen?: (id: string) => void;
    /** The same for a reservation without a table, which leads to choosing one. */
    onOpenUnassigned?: (id: string) => void;
}

const countLabel = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** The Scheduler on a phone, where the grid shows too few tables: who needs a table, and who comes next. */
function SchedulePhoneDay({
    date, dateLabel, now, reservations, unassignedIds, matchedIds, guests, tables, timeZone, onClearSearch, onToday, onOpen, onOpenUnassigned,
}: SchedulePhoneDayProps) {
    // The day whose earlier guests are shown, so another day starts folded again.
    const [expandedDate, setExpandedDate] = useState<string | null>(null);
    const day = useMemo(() => buildScheduleRows(reservations, guests, tables, timeZone), [reservations, guests, tables, timeZone]);
    const rows = day.filter(({reservation}) => !matchedIds || matchedIds.has(reservation.id));
    // A search shows everything it finds in the list itself.
    const unassigned = matchedIds ? [] : rows.filter(({reservation}) => unassignedIds.has(reservation.id));
    const placed = rows.filter((row) => !unassigned.includes(row));
    const earlier = placed.filter((row) => !isStillExpected(row, now));
    const showsEarlier = Boolean(matchedIds) || expandedDate === date;
    const shown = showsEarlier ? placed : placed.filter((row) => !earlier.includes(row));
    const firstUpcoming = shown.find(({startsAt}) => startsAt !== undefined && startsAt > now);
    const drawn = useGrowingList(shown, `${date} ${showsEarlier}`);
    const total = countLabel(reservations.length, 'reservation');

    return (
        <Stack spacing={2}>
            {unassigned.length > 0 && (
                <FormSection collapsible detached title='Needs a table' description={countLabel(unassigned.length, 'reservation')} Icon={PendingActionsRounded}>
                    <Stack component='ul' aria-label='Reservations without a table' tabIndex={0} spacing={1}
                        sx={{m: 0, p: 0, listStyle: 'none', maxHeight: 300, overflowY: 'auto', scrollbarWidth: 'none'}}>
                        {unassigned.map((row) => (
                            <li key={row.reservation.id}>
                                <ScheduleReservationRow row={row} showTable={false} onOpen={onOpenUnassigned} />
                            </li>
                        ))}
                    </Stack>
                </FormSection>
            )}
            <Stack component='section' aria-label='Reservations of the day' spacing={1}>
                <Stack direction='row' spacing={1} sx={{alignItems: 'center', justifyContent: 'space-between'}}>
                    <Box sx={{minWidth: 0}}>
                        <Typography component='h2' noWrap sx={{fontSize: '1rem', fontWeight: 700}}>{dateLabel}</Typography>
                        <Typography role='status' variant='body2' noWrap sx={{color: 'text.secondary'}}>
                            {matchedIds ? `${rows.length} of ${total}`
                                : `${total} · ${countLabel(reservations.reduce((sum, {guestsCount}) => sum + guestsCount, 0), 'guest')}`}
                        </Typography>
                    </Box>
                    {(matchedIds || onToday) && <Button onClick={matchedIds ? onClearSearch : onToday} sx={{minHeight: 44, flexShrink: 0, textTransform: 'none'}}>
                        {matchedIds ? 'Clear search' : 'Today'}
                    </Button>}
                </Stack>
                {earlier.length > 0 && !matchedIds && (
                    <Button onClick={() => setExpandedDate(showsEarlier ? null : date)} aria-expanded={showsEarlier} sx={{minHeight: 44, textTransform: 'none'}}>
                        {showsEarlier ? 'Hide earlier' : `Show ${earlier.length} seated or earlier`}
                    </Button>
                )}
                {drawn.map((row) => {
                    const {id} = row.reservation;

                    return <Fragment key={id}>
                        {row === firstUpcoming && <Divider role='presentation' sx={{color: 'primary.light', fontSize: '0.75rem', fontWeight: 700}}>
                            Now {formatScheduleTime(now, timeZone)}
                        </Divider>}
                        <ScheduleReservationRow row={row} onOpen={unassignedIds.has(id) ? onOpenUnassigned : onOpen} />
                    </Fragment>;
                })}
                {shown.length === 0 && (rows.length === 0 ? (
                    <Box sx={{py: 3}}>
                        <EmptyListMessage
                            icon={matchedIds ? <SearchOffRounded sx={{fontSize: 48, color: 'textMuted'}} /> : <EventBusyRounded sx={{fontSize: 48, color: 'textMuted'}} />}
                            title={matchedIds ? 'No matching reservations' : 'No reservations'}
                            description={matchedIds ? 'Try another name.' : 'Reservations of this day show up here.'}
                        />
                    </Box>
                ) : (
                    <Typography variant='body2' sx={{py: 1, textAlign: 'center', color: 'text.secondary'}}>
                        {unassigned.length > 0 ? 'Nobody else is expected.' : 'No more guests are expected.'}
                    </Typography>
                ))}
            </Stack>
        </Stack>
    );
}

export default SchedulePhoneDay;
