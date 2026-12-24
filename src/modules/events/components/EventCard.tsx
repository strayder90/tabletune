import {Box, Divider, Stack, Typography} from '@mui/material';
import {
    AccessTimeRounded,
    CalendarTodayRounded,
    CancelOutlined,
    CheckCircleOutlineRounded,
    ConfirmationNumberOutlined,
    EditNoteRounded,
    FlagOutlined,
    RestaurantRounded,
    SellOutlined,
    TaskAltRounded,
} from '@mui/icons-material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import {usePermissionGate} from '@/hooks/permissions.hooks';
import {PermissionAction} from '@/utils/permission';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import EventCardDetail from '@modules/events/components/EventCardDetail';
import EventCardMenu from '@modules/events/components/EventCardMenu';
import EventCategoryPicker from '@modules/events/components/EventCategoryPicker';
import EventGuestCount from '@modules/events/components/EventGuestCount';
import type {EventCardProps, EventDisplayStatus} from '@modules/events/types';
import {accentColorValues, statusColors, statusDisplayLabels} from '@modules/events/utils/eventsData';
import {NO_CATEGORY_LABEL} from '@modules/events/utils/eventCategories';

const STATUS_ICONS: Record<EventDisplayStatus, SvgIconComponent> = {
    draft: EditNoteRounded,
    confirmed: CheckCircleOutlineRounded,
    cancelled: CancelOutlined,
    completed: TaskAltRounded,
};

function EventCard({
    event, savingCategory = false, onClick, onEdit, onSetActive, onDelete, onCategoryChange,
}: EventCardProps): React.JSX.Element {
    // Read-only roles get no overflow affordance rather than a menu whose every
    // entry would be denied. The card itself stays a read affordance.
    const {can} = usePermissionGate();
    const canUpdate = can('events', PermissionAction.UPDATE);
    const canDelete = can('events', PermissionAction.DELETE);

    const today = new Date().toISOString().split('T')[0];
    const isPastEvent = event.dateIso < today;
    const isOverdueActive = event.isActive && isPastEvent;

    const statusColor = statusColors[event.status];
    const StatusIcon = STATUS_ICONS[event.status];

    return (
        <CardFrame accentColor={statusColor} onClick={onClick}>
            <Stack direction='row' spacing={1.75}>
                <Stack
                    data-testid='event-date-block'
                    sx={{
                        alignItems: 'center',
                        justifyContent: 'center',
                        alignSelf: 'flex-start',
                        flexShrink: 0,
                        width: 68,
                        height: 68,
                        borderRadius: '14px',
                        border: 1,
                        borderColor: 'glassBorder',
                        bgcolor: 'glassBackground',
                        color: 'text.primary',
                        ...(isOverdueActive && {
                            backgroundColor: 'rgba(239, 68, 68, 0.14)',
                            borderColor: 'rgba(239, 68, 68, 0.45)',
                            boxShadow: '0 0 14px rgba(239, 68, 68, 0.45), 0 0 4px rgba(239, 68, 68, 0.55)',
                            color: 'error.main',
                        }),
                    }}
                >
                    <Typography
                        sx={{
                            fontSize: '0.75rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '0.04em',
                            color: isOverdueActive ? 'error.main' : accentColorValues[event.date.accent],
                        }}
                    >
                        {event.date.month}
                    </Typography>
                    <Typography sx={{fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.15}}>{event.date.day}</Typography>
                </Stack>

                <Box sx={{flex: 1, minWidth: 0}}>
                    <Typography
                        noWrap
                        title={event.name}
                        sx={{fontSize: '1.2rem', fontWeight: 700, color: 'text.primary', pr: canUpdate || canDelete ? 5.5 : 0}}
                    >
                        {event.name}
                    </Typography>
                    {/* The line before each item is clipped at the start of a row, so it only shows between date and time. */}
                    <Box sx={{overflow: 'hidden', mt: 0.75}}>
                        <Stack
                            direction='row'
                            useFlexGap
                            sx={{
                                flexWrap: 'wrap', rowGap: 0.5, ml: '-13px',
                                '& > *': {px: 1.5, borderLeft: 1, borderColor: 'borderLight'},
                            }}
                        >
                            <CardMeta Icon={CalendarTodayRounded}>{event.dateTime}</CardMeta>
                            <CardMeta Icon={AccessTimeRounded}>{event.startTime}</CardMeta>
                        </Stack>
                    </Box>
                    <Box sx={{mt: 0.75}}>
                        <CardMeta Icon={ConfirmationNumberOutlined}>
                            Entry Price:{' '}
                            <Box component='span' sx={{fontWeight: 600, color: 'text.primary'}}>{event.entryPrice}</Box>
                        </CardMeta>
                    </Box>
                    {event.isActive && (
                        <Stack direction='row' spacing={1} sx={{alignItems: 'center', mt: 0.75}}>
                            <CardMeta Icon={FlagOutlined}>Status</CardMeta>
                            <Stack
                                direction='row'
                                spacing={0.75}
                                sx={{
                                    alignItems: 'center', px: 1.25, py: 0.375, borderRadius: 5, border: 1,
                                    color: 'success.light',
                                    borderColor: ({palette}) => alpha(palette.success.main, 0.35),
                                    bgcolor: ({palette}) => alpha(palette.success.main, 0.16),
                                }}
                            >
                                <Box sx={{width: 8, height: 8, borderRadius: '50%', bgcolor: 'currentColor'}} />
                                <Typography sx={{fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase'}}>Active</Typography>
                            </Stack>
                        </Stack>
                    )}
                </Box>

                {(canUpdate || canDelete) && (
                    <Box sx={{position: 'absolute', top: 12, right: 12}}>
                        <EventCardMenu
                            isActive={event.isActive}
                            canActivate={!isPastEvent}
                            onEdit={onEdit}
                            onSetActive={onSetActive}
                            onDelete={onDelete}
                        />
                    </Box>
                )}
            </Stack>

            <Box
                sx={{
                    // The category side is a little wider, just enough for its longest names on one line on most phones.
                    display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) auto minmax(6.75rem, 1fr)', columnGap: 1,
                    py: 0.75, borderTop: 1, borderBottom: 1, borderColor: 'divider',
                }}
            >
                {canUpdate && onCategoryChange
                    ? <EventCategoryPicker value={event.categoryLabel} saving={savingCategory} onChange={onCategoryChange} />
                    : <EventCardDetail Icon={SellOutlined} label='Category' value={event.categoryLabel || NO_CATEGORY_LABEL} />}
                <Divider orientation='vertical' flexItem />
                <Box sx={{placeSelf: 'center', maxWidth: '100%'}}>
                    <EventCardDetail Icon={RestaurantRounded} value={event.floorMapName || 'No floor map'} />
                </Box>
            </Box>

            <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mt: 'auto'}}>
                <EventGuestCount guestsConfirmed={event.guestsConfirmed} guestsTotal={event.guestsTotal} guestsWaiting={event.guestsWaiting} />
                <Stack
                    direction='row'
                    spacing={0.75}
                    sx={{
                        alignItems: 'center', px: 1.25, py: 0.5, borderRadius: 5, border: 1,
                        color: statusColor, borderColor: alpha(statusColor, 0.3), bgcolor: alpha(statusColor, 0.12),
                    }}
                >
                    <StatusIcon sx={{fontSize: 17}} />
                    <Typography sx={{fontSize: '0.78rem', fontWeight: 600}}>{statusDisplayLabels[event.status]}</Typography>
                </Stack>
            </Stack>
        </CardFrame>
    );
}

export default EventCard;
