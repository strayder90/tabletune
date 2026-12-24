import {Box, Divider, Stack, Typography, useTheme} from '@mui/material';
import type {Theme} from '@mui/material';
import {
    BoltOutlined,
    ChevronRight,
    ManageAccountsOutlined,
    PeopleOutlined,
    PersonOutlined,
    StarOutlined,
    StarRounded,
    TableRestaurantOutlined,
} from '@mui/icons-material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import type {Role} from '@/types/firestore';
import type {RoleCardProps} from '@/modules/permissions/types';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import StatusPill from '@modules/app/components/StatusPill';
import {DEFAULT_ROLE_KIND_LABELS} from '@/modules/permissions/constants/roleCatalog';
import {countRoleActions} from '@/modules/permissions/utils/roleStats';

/** Keyed on the seeded `kind`, never on role names or ids; a role of the organization itself has none. */
function getRoleLook(role: Role, {palette}: Theme): {accent: string; Icon: SvgIconComponent} {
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

/** Summary of a role. The whole card is one button that opens the edit dialog. */
function RoleCard({role, assignedCount, totalActions, onEdit}: RoleCardProps): React.JSX.Element {
    const {accent, Icon} = getRoleLook(role, useTheme());

    return (
        <CardFrame asButton accentColor={accent} onClick={() => onEdit(role)} testId={`role-card-${role.id}`}>
            <Stack direction='row' spacing={{xs: 1.5, sm: 2}}>
                <Box
                    aria-hidden
                    sx={{
                        width: {xs: 48, sm: 56}, height: {xs: 48, sm: 56}, flexShrink: 0, display: 'grid', placeItems: 'center',
                        borderRadius: '50%', border: 1, borderColor: alpha(accent, 0.7), color: 'common.white',
                        background: `linear-gradient(145deg, ${alpha(accent, 0.7)}, ${alpha(accent, 0.35)})`,
                    }}
                >
                    <Icon sx={{fontSize: {xs: 26, sm: 30}}} />
                </Box>
                <Divider orientation='vertical' flexItem />
                <Stack spacing={0.75} sx={{flex: 1, minWidth: 0}}>
                    {/* Only the title leaves room for the arrow; the lines below it use the full width. */}
                    <Stack direction='row' useFlexGap sx={{flexWrap: 'wrap', alignItems: 'center', columnGap: 1.25, rowGap: 0.5, pr: 5}}>
                        <Typography component='h3' data-testid={`role-name-${role.id}`} sx={{fontWeight: 700, fontSize: '1.15rem', lineHeight: 1.3, overflowWrap: 'anywhere'}}>
                            {role.name}
                        </Typography>
                        <Box data-testid={`role-type-${role.id}`} sx={{display: 'inline-flex'}}>
                            {role.kind
                                ? <StatusPill label='Default' color={accent} Icon={StarRounded} />
                                : <StatusPill label='Custom' color={accent} dot={false} />}
                        </Box>
                    </Stack>
                    <CardMeta Icon={PeopleOutlined}>{role.kind ? DEFAULT_ROLE_KIND_LABELS[role.kind] : 'Custom Role'}</CardMeta>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>{role.description}</Typography>
                </Stack>
            </Stack>
            <Box
                aria-hidden
                sx={{
                    position: 'absolute', top: 14, right: 14, width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: '50%',
                    border: 1, borderColor: 'glassBorder', bgcolor: 'glassBackground', color: 'text.primary',
                }}
            >
                <ChevronRight sx={{fontSize: 22}} />
            </Box>
            <Stack
                direction='row'
                spacing={2}
                divider={<Divider orientation='vertical' flexItem />}
                sx={{mt: 'auto', pt: 1.5, borderTop: 1, borderColor: 'glassBorder'}}
            >
                <Box data-testid={`role-actions-${role.id}`}>
                    <CardMeta Icon={BoltOutlined}>{`${countRoleActions(role)} of ${totalActions} actions`}</CardMeta>
                </Box>
                <Box data-testid={`role-users-${role.id}`}>
                    <CardMeta Icon={PeopleOutlined}>{`${assignedCount} ${assignedCount === 1 ? 'user' : 'users'}`}</CardMeta>
                </Box>
            </Stack>
        </CardFrame>
    );
}

export default RoleCard;
