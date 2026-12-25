import {Box, Button, Typography} from '@mui/material';
import {alpha, useTheme} from '@mui/material/styles';
import EventOutlined from '@mui/icons-material/EventOutlined';
import RestaurantRounded from '@mui/icons-material/RestaurantRounded';

import StatusPill from '@modules/app/components/StatusPill';
import type {ReservationMode} from '@/hooks/useReservationMode';
import type {useOperationsTab} from '@/hooks/useOperationsTab';
import {describeService, getServicePhase} from '@/utils/operations';
import type {OperationsTab} from '@redux/reservations/ReservationsSlice';

const RADIUS = '30px';
/** Beside the calendar button on the smallest phones the working hours need more than half, and the room of the icons. */
const TIGHT = '@container (max-width: 300px)';
const TIGHT_DAY_SHARE = 62;

interface OperationsTabsProps {
    mode: Pick<ReservationMode, 'hours' | 'now'>;
    operations: Pick<ReturnType<typeof useOperationsTab>, 'tab' | 'event' | 'setTab' | 'showTabs' | 'isDayClosed' | 'cancelledEvent'>;
    /** For a page about today only: disables day to day after working hours, and the event when tonight's is cancelled. */
    todayOnly?: boolean;
    onChange?: (tab: OperationsTab) => void;
}

/** Day to day or event: the two halves of a venue that runs both on one floor. */
function OperationsTabs({mode: {hours, now}, operations, todayOnly = false, onChange}: OperationsTabsProps) {
    const {palette} = useTheme();
    const {tab, event, setTab, showTabs, isDayClosed, cancelledEvent} = operations;
    // Pages that also plan other days still open the next event, if there is one.
    const isCalledOff = cancelledEvent !== null && (todayOnly || !event);

    if (!showTabs) return null;

    const service = describeService(hours, now);
    const serviceColor = getServicePhase(hours, now) === 'open' ? palette.success.light : palette.error.light;
    const isDay = tab === 'day';

    const tabs = [
        {
            value: 'day', label: 'Day to day', Icon: RestaurantRounded, disabled: todayOnly && isDayClosed,
            detail: service && <StatusPill dense uppercase={false} label={service} color={serviceColor} />,
        },
        {value: 'event', label: 'Event', Icon: EventOutlined, disabled: isCalledOff, detail: null},
    ] as const;

    return (
        <Box role='group' aria-label='Day to day or event' sx={{containerType: 'inline-size', width: '100%', maxWidth: {sm: 440}}}>
            <Box
                sx={{
                    position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', borderRadius: RADIUS,
                    bgcolor: 'glassBackground', boxShadow: `inset 0 0 0 1px ${palette.glassBorder}`,
                    [TIGHT]: {gridTemplateColumns: `${TIGHT_DAY_SHARE}% minmax(0, 1fr)`},
                }}
            >
                {/* One highlight for both halves, so it slides across instead of jumping. */}
                <Box
                    aria-hidden
                    sx={{
                        position: 'absolute', top: 0, bottom: 0, left: 0, width: '50%', borderRadius: RADIUS,
                        // Moved by transform, which stays smooth while the page is busy loading the other half.
                        transform: isDay ? 'none' : 'translateX(50cqw)', transition: 'transform 280ms cubic-bezier(0.4, 0, 0.2, 1)',
                        border: 1, borderColor: alpha(palette.primary.main, 0.6),
                        background: `linear-gradient(110deg, ${alpha(palette.primary.main, 0.38)}, ${alpha(palette.secondary.main, 0.3)})`,
                        [TIGHT]: isDay ? {width: `${TIGHT_DAY_SHARE}%`} : {width: `${100 - TIGHT_DAY_SHARE}%`, transform: `translateX(${TIGHT_DAY_SHARE}cqw)`},
                        '@media (prefers-reduced-motion: reduce)': {transition: 'none'},
                    }}
                />
                {tabs.map(({value, label, detail, Icon, disabled}) => {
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
                            sx={{
                                gap: {xs: 1, sm: 1.75}, minWidth: 0, minHeight: 58, px: 1, py: 0.75, borderRadius: RADIUS,
                                color: 'text.primary', textAlign: 'left', textTransform: 'none',
                            }}
                        >
                            <Icon
                                sx={{
                                    fontSize: {xs: 20, sm: 24}, flexShrink: 0, color: disabled ? 'inherit' : selected ? 'common.white' : 'primary.main',
                                    transition: 'color 280ms', [TIGHT]: {display: 'none'},
                                }}
                            />
                            <Box sx={{minWidth: 0}}>
                                <Typography component='span' sx={{display: 'block', fontSize: {xs: '0.875rem', sm: '0.9375rem'}, fontWeight: 600, lineHeight: 1.4}}>
                                    {label}
                                </Typography>
                                {detail}
                            </Box>
                        </Button>
                    );
                })}
            </Box>
        </Box>
    );
}

export default OperationsTabs;
