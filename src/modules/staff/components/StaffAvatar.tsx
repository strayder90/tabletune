import PersonAddAlt1Outlined from '@mui/icons-material/PersonAddAlt1Outlined';

import GradientAvatar from '@modules/app/components/GradientAvatar';
import type {StaffMember} from '@modules/staff/types';

/** Initials of a staff member, or an "add person" icon while there is no one yet. */
function StaffAvatar({firstName = '', lastName = ''}: Partial<Pick<StaffMember, 'firstName' | 'lastName'>>) {
    return (
        <GradientAvatar>
            {(firstName.charAt(0) + lastName.charAt(0)).toUpperCase() || <PersonAddAlt1Outlined />}
        </GradientAvatar>
    );
}

export default StaffAvatar;
