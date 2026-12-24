import StatusPill from '@modules/app/components/StatusPill';
import type {StaffStatus} from '@modules/staff/types';
import {STATUS_STYLE} from '@modules/staff/styles/staffColors';

function StaffStatusPill({status}: {status: StaffStatus}) {
    const {dot, label} = STATUS_STYLE[status];

    return <StatusPill label={label} color={dot} />;
}

export default StaffStatusPill;
