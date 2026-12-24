import {Box, Divider, Stack, Typography, useTheme} from '@mui/material';
import {BoltOutlined, ChevronRight, PeopleOutlined, StarRounded} from '@mui/icons-material';

import type {RoleCardProps} from '@/modules/permissions/types';
import CardFrame from '@modules/app/components/CardFrame';
import CardMeta from '@modules/app/components/CardMeta';
import StatusPill from '@modules/app/components/StatusPill';
import RoleAvatar from '@/modules/permissions/components/RoleAvatar';
import {DEFAULT_ROLE_KIND_LABELS} from '@/modules/permissions/constants/roleCatalog';
import {getRoleLook} from '@/modules/permissions/utils/roleLook';
import {countRoleActions} from '@/modules/permissions/utils/roleStats';

/** Summary of a role. The whole card is one button that opens the edit dialog. */
function RoleCard({role, assignedCount, totalActions, onEdit}: RoleCardProps): React.JSX.Element {
    const {accent} = getRoleLook(role, useTheme());

    return (
        <CardFrame asButton accentColor={accent} onClick={() => onEdit(role)} testId={`role-card-${role.id}`}>
            <Stack direction='row' spacing={{xs: 1.5, sm: 2}}>
                <RoleAvatar role={role} size={{xs: 48, sm: 56}} />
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
