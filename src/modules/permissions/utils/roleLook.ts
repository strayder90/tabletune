import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import StarOutlined from '@mui/icons-material/StarOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';
import type {SvgIconComponent} from '@mui/icons-material';
import type {Theme} from '@mui/material';

import type {Role} from '@/types/firestore';

/** Keyed on the seeded `kind`, never on role names or ids; a role of the organization itself has none. */
export function getRoleLook(role: Role, {palette}: Theme): {accent: string; Icon: SvgIconComponent} {
    switch (role.kind) {
        case 'manager':
            return {accent: palette.roleManager, Icon: ManageAccountsOutlined};
        case 'hostess':
            return {accent: palette.roleHostess, Icon: PersonOutlined};
        case 'staff':
            return {accent: palette.roleStaff, Icon: TableRestaurantOutlined};
        default:
            return {accent: palette.secondary.main, Icon: StarOutlined};
    }
}
