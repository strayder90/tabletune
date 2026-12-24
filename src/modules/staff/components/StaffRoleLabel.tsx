import {Stack, Typography} from '@mui/material';
import {ConciergeBell, Crown, ShieldHalf, UserRound} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import type {StaffRole} from '@modules/staff/types';
import {STAFF_ROLE_LABELS} from '@modules/staff/types';

const ROLE_ICONS: Record<StaffRole, LucideIcon> = {
    venue_owner: Crown,
    manager: ShieldHalf,
    hostess: ConciergeBell,
    staff: UserRound,
};

function StaffRoleLabel({role, iconColor = 'text.primary'}: {role: StaffRole; iconColor?: string}) {
    const Icon = ROLE_ICONS[role] ?? UserRound;

    return (
        <Stack direction='row' spacing={1} sx={{alignItems: 'center', color: iconColor}}>
            <Icon size={18} aria-hidden />
            <Typography variant='body2' sx={{color: 'text.secondary', whiteSpace: 'nowrap'}}>{STAFF_ROLE_LABELS[role]}</Typography>
        </Stack>
    );
}

export default StaffRoleLabel;
