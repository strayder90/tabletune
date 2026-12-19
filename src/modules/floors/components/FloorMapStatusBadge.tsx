import StatusBadge from '@modules/app/components/StatusBadge';
import {STATUS_ACTIVE, STATUS_DISABLED, STATUS_ACTIVE_BG, STATUS_INACTIVE_BG} from '@utils/mui/colorTokens';

const STATUS_STYLE = {
    active: {dot: STATUS_ACTIVE, bg: STATUS_ACTIVE_BG, label: 'Active', text: STATUS_ACTIVE},
    inactive: {dot: STATUS_DISABLED, bg: STATUS_INACTIVE_BG, label: 'Inactive', text: STATUS_DISABLED},
} as const;

function FloorMapStatusBadge({active}: {active: boolean}) {
    const status = active ? STATUS_STYLE.active : STATUS_STYLE.inactive;

    return <StatusBadge label={status.label} dot={status.dot} background={status.bg} color={status.text} />;
}

export default FloorMapStatusBadge;
