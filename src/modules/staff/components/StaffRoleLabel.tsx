import {Stack, Typography} from '@mui/material';
import {ConciergeBell, Crown, ShieldHalf, Star, UserRound} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';

import type {StaffMember, StaffRole} from '@modules/staff/types';
import {getRoleName} from '@modules/staff/utils/staffRole';

const ROLE_ICONS: Record<StaffRole, LucideIcon> = {
    venue_owner: Crown,
    manager: ShieldHalf,
    hostess: ConciergeBell,
    staff: UserRound,
};

type StaffRoleLabelProps = Partial<Pick<StaffMember, 'role' | 'customRole'>> & {iconColor?: string};

function StaffRoleLabel({role = 'staff', customRole, iconColor = 'text.primary'}: StaffRoleLabelProps) {
    const Icon = customRole ? Star : ROLE_ICONS[role] ?? UserRound;

    return (
        <Stack direction='row' spacing={1} sx={{alignItems: 'center', color: iconColor}}>
            <Icon size={18} aria-hidden />
            <Typography variant='body2' sx={{color: 'text.secondary', minWidth: 0, overflowWrap: 'anywhere'}}>{getRoleName({role, customRole})}</Typography>
        </Stack>
    );
}

export default StaffRoleLabel;
