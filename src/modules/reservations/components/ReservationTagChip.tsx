import StatusPill from '@modules/app/components/StatusPill';
import {TAG_COLORS} from '@modules/reservations/types';
import {STATUS_DISABLED} from '@utils/mui/colorTokens';

function ReservationTagChip({tag}: {tag: string}) {
    return <StatusPill dot={false} label={tag} color={TAG_COLORS[tag] ?? STATUS_DISABLED} />;
}

export default ReservationTagChip;
