import {useTheme} from '@mui/material/styles';
import EventOutlined from '@mui/icons-material/EventOutlined';
import RestaurantRounded from '@mui/icons-material/RestaurantRounded';

import PillTabs from '@modules/app/components/PillTabs';
import StatusPill from '@modules/app/components/StatusPill';
import type {ReservationMode} from '@/hooks/useReservationMode';
import type {useOperationsTab} from '@/hooks/useOperationsTab';
import {describeService, getServicePhase} from '@/utils/operations';
import type {OperationsTab} from '@redux/reservations/ReservationsSlice';

interface OperationsTabsProps {
    mode: Pick<ReservationMode, 'hours' | 'now'>;
    operations: Pick<ReturnType<typeof useOperationsTab>, 'tab' | 'event' | 'setTab' | 'showTabs' | 'isDayClosed' | 'cancelledEvent'>;
    /** For a page about today only: disables day to day after working hours. */
    todayOnly?: boolean;
    onChange?: (tab: OperationsTab) => void;
}

/** Day to day or event: the two halves of a venue that runs both on one floor. */
function OperationsTabs({mode: {hours, now}, operations, todayOnly = false, onChange}: OperationsTabsProps) {
    const {palette} = useTheme();
    const {tab, event, setTab, showTabs, isDayClosed, cancelledEvent} = operations;

    if (!showTabs) return null;

    const service = describeService(hours, now);
    const serviceColor = getServicePhase(hours, now) === 'open' ? palette.success.light : palette.error.light;

    const tabs = [
        {
            value: 'day' as const, label: 'Day to day', Icon: RestaurantRounded, disabled: todayOnly && isDayClosed,
            detail: service && <StatusPill dense uppercase={false} label={service} color={serviceColor} />,
        },
        {value: 'event' as const, label: 'Event', Icon: EventOutlined, disabled: cancelledEvent !== null && !event},
    ] as const;

    return (
        <PillTabs
            label='Day to day or event'
            tabs={tabs}
            value={tab}
            // The working hours need more than half of a small phone.
            tightFirstShare={62}
            onChange={(value) => {
                setTab(value);
                onChange?.(value);
            }}
        />
    );
}

export default OperationsTabs;
