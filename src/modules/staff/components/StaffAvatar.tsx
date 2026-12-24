import {Avatar} from '@mui/material';
import {PersonAddAlt1Outlined} from '@mui/icons-material';

import type {StaffMember} from '@modules/staff/types';

function StaffAvatar({firstName = '', lastName = ''}: Partial<Pick<StaffMember, 'firstName' | 'lastName'>>) {
    return (
        <Avatar sx={{width: 56, height: 56, fontSize: '1.2rem', fontWeight: 700, color: 'common.white', background: ({palette}) => palette.gradientPrimary}}>
            {(firstName.charAt(0) + lastName.charAt(0)).toUpperCase() || <PersonAddAlt1Outlined />}
        </Avatar>
    );
}

export default StaffAvatar;
