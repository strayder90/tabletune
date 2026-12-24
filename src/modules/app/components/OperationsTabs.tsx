import {Box, Button, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';
import {EventOutlined, RestaurantOutlined} from '@mui/icons-material';

import type {ReservationMode} from '@/hooks/useReservationMode';
import type {useOperationsTab} from '@/hooks/useOperationsTab';
import {describeEventTime, describeService, getServicePhase} from '@/utils/operations';
import type {OperationsTab} from '@redux/reservations/ReservationsSlice';

interface OperationsTabsProps {
    mode: Pick<ReservationMode, 'hours' | 'now'>;
    operations: Pick<ReturnType<typeof useOperationsTab>, 'tab' | 'event' | 'setTab' | 'showTabs' | 'isDayClosed' | 'cancelledEvent'>;
    /** For a page about today only: disables day to day after working hours, and the event when tonight's is cancelled. */
    todayOnly?: boolean;
    onChange?: (tab: OperationsTab) => void;
}

/** Day to day or event: the two halves of a venue that runs both on one floor. */
function OperationsTabs({mode: {hours, now}, operations, todayOnly = false, onChange}: OperationsTabsProps) {
    const {tab, event, setTab, showTabs, isDayClosed, cancelledEvent} = operations;
    // Pages that also plan other days still open the next event, if there is one.
    const calledOff = cancelledEvent && (todayOnly || !event) ? cancelledEvent : null;

    if (!showTabs) return null;

    const eventDetail = calledOff ? `${calledOff.name} · Cancelled` : event ? `${event.name} · ${describeEventTime(event, hours, now)}` : '';

    const tabs = [
        {value: 'day', label: 'Day to day', detail: describeService(hours, now), detailColor: getServicePhase(hours, now) === 'open' ? 'success.main' : 'error.main',
            Icon: RestaurantOutlined, disabled: todayOnly && isDayClosed},
        {value: 'event', label: 'Event', detail: eventDetail, detailColor: calledOff ? 'inherit' : 'text.secondary', Icon: EventOutlined, disabled: calledOff !== null},
    ] as const;

    return (
        <Box
            role='group'
            aria-label='Day to day or event'
            sx={{
                display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 0.5, p: 0.5, width: '100%', maxWidth: {sm: 520},
                border: 1, borderColor: 'glassBorder', borderRadius: '14px', bgcolor: 'glassBackground',
            }}
        >
            {tabs.map(({value, label, detail, detailColor, Icon, disabled}) => {
                const selected = tab === value;

                return (
                    <Button
                        key={value}
                        aria-pressed={selected}
                        disabled={disabled}
                        onClick={() => {
                            if (selected) return;

                            setTab(value);
                            onChange?.(value);
                        }}
                        sx={({palette}) => ({
                            justifyContent: 'flex-start', gap: {xs: 0.75, sm: 1.25}, minWidth: 0, minHeight: 52, px: {xs: 1, sm: 1.5}, py: 0.75, borderRadius: '10px',
                            border: 1, borderColor: selected ? alpha(palette.primary.main, 0.45) : 'transparent',
                            bgcolor: selected ? alpha(palette.primary.main, 0.16) : 'transparent',
                            color: selected ? 'text.primary' : 'text.secondary', textAlign: 'left', textTransform: 'none',
                        })}
                    >
                        <Icon sx={{fontSize: 20, flexShrink: 0, color: selected ? 'primary.main' : 'inherit'}} />
                        <Box sx={{minWidth: 0}}>
                            <Typography component='span' sx={{display: 'block', fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.3}}>{label}</Typography>
                            <Typography component='span' noWrap title={detail} sx={{display: 'block', fontSize: '0.75rem', lineHeight: 1.3, color: detailColor}}>
                                {detail}
                            </Typography>
                        </Box>
                    </Button>
                );
            })}
        </Box>
    );
}

export default OperationsTabs;
