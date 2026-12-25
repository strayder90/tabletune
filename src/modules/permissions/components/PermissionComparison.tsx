import {useState} from 'react';
import {Box, ButtonBase, FormControlLabel, Stack, Switch, Tooltip, Typography, useTheme} from '@mui/material';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import RemoveRounded from '@mui/icons-material/RemoveRounded';

import type {PermissionGroup, Role} from '@/types/firestore';
import SearchInput from '@modules/app/components/SearchInput';
import RoleAvatar from '@/modules/permissions/components/RoleAvatar';
import {PERMISSION_GROUPS, permissionGroupMeta} from '@/modules/permissions/constants/roleCatalog';
import {SectionCard} from '@/modules/permissions/styles/PermissionsPage.styles';
import {PERMISSION_ROWS, rolesDiffer} from '@/modules/permissions/utils/permissionRows';
import type {PermissionRow} from '@/modules/permissions/utils/permissionRows';
import {getRoleLook} from '@/modules/permissions/utils/roleLook';
import {filterPermissionsBySearch} from '@/modules/permissions/utils/roleStats';

const ROLE_COLUMN_SX = {width: 44, flexShrink: 0, display: 'grid', placeItems: 'center'} as const;
/** With many roles a group scrolls sideways; the names of the permissions stay in view. */
const LABEL_SX = {position: 'sticky', left: 0, zIndex: 1, flex: '1 0 116px', width: 0, pl: 1.5, py: 0.75, bgcolor: 'inherit'} as const;

interface PermissionComparisonProps {
    roles: Role[];
    usersPerRole: Record<string, number>;
    onEdit: (role: Role) => void;
}

function RoleButton({role, users, onEdit}: {role: Role; users: number; onEdit: () => void}) {
    return (
        <ButtonBase
            onClick={onEdit}
            aria-label={`Edit ${role.name}`}
            sx={{
                gap: 1, minHeight: 44, pl: 0.75, pr: 1.5, borderRadius: '999px', border: 1, borderColor: 'glassBorder', bgcolor: 'glassBackground',
                '&:hover, &:focus-visible': {borderColor: 'primary.main'},
            }}
        >
            <RoleAvatar role={role} size={30} />
            <Typography component='span' variant='body2' sx={{fontWeight: 700}}>{role.name}</Typography>
            <Typography component='span' variant='caption' sx={{display: {xs: 'none', sm: 'inline'}, color: 'text.secondary'}}>{`${users} ${users === 1 ? 'user' : 'users'}`}</Typography>
            <EditOutlined sx={{display: {xs: 'none', sm: 'block'}, fontSize: 16, color: 'text.secondary'}} />
        </ButtonBase>
    );
}

function AccessMark({role, allowed}: {role: Role; allowed: boolean}) {
    const {accent} = getRoleLook(role, useTheme());
    const text = `${role.name}: ${allowed ? 'yes' : 'no'}`;

    return (
        <Tooltip title={text}>
            <Box role='img' sx={ROLE_COLUMN_SX}>
                {allowed ? <CheckCircleRounded sx={{fontSize: 20, color: accent}} /> : <RemoveRounded sx={{fontSize: 18, color: 'text.disabled'}} />}
            </Box>
        </Tooltip>
    );
}

function GroupCard({group, rows, roles}: {group: PermissionGroup; rows: PermissionRow[]; roles: Role[]}) {
    const {icon: Icon, color} = permissionGroupMeta[group.id];

    return (
        <SectionCard role='region' aria-label={group.label} sx={{breakInside: 'avoid', mb: {xs: 1.5, md: 2}, overflowX: 'auto'}}>
            <Stack direction='row' sx={{alignItems: 'center', minWidth: 'fit-content', pr: 1.5, py: 0.25, bgcolor: 'backgroundSurfaceLight'}}>
                <Stack direction='row' spacing={1} sx={{...LABEL_SX, alignItems: 'center'}}>
                    <Icon sx={{fontSize: 20, color}} />
                    <Typography component='h3' variant='body2' sx={{minWidth: 0, fontWeight: 700}}>{group.label}</Typography>
                </Stack>
                {roles.map((role) => (
                    <Tooltip key={role.id} title={role.name}>
                        <Box sx={ROLE_COLUMN_SX}><RoleAvatar role={role} size={28} /></Box>
                    </Tooltip>
                ))}
            </Stack>
            {rows.map((row) => (
                <Stack
                    key={row.id}
                    direction='row'
                    data-testid={`perm-row-${row.id}`}
                    sx={{alignItems: 'center', minWidth: 'fit-content', minHeight: 40, pr: 1.5, borderTop: 1, borderColor: 'glassBorder', bgcolor: 'backgroundSurface'}}
                >
                    <Typography variant='body2' sx={{...LABEL_SX, color: 'text.secondary'}}>{row.label}</Typography>
                    {roles.map((role) => <AccessMark key={role.id} role={role} allowed={row.isAllowed(role)} />)}
                </Stack>
            ))}
        </SectionCard>
    );
}

/** Every permission beside every role, to see who can do what and where the roles differ. */
function PermissionComparison({roles, usersPerRole, onEdit}: PermissionComparisonProps) {
    const [search, setSearch] = useState('');
    const [onlyDifferences, setOnlyDifferences] = useState(false);
    const rows = filterPermissionsBySearch([...PERMISSION_ROWS], search).filter((row) => !onlyDifferences || rolesDiffer(row, roles));

    return (
        <Stack spacing={2}>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5} sx={{alignItems: {sm: 'center'}, justifyContent: 'space-between'}}>
                <SearchInput value={search} onChange={setSearch} placeholder='Search permissions...' testId='permissions-search' sx={{width: {xs: '100%', sm: 300}}} />
                <FormControlLabel
                    label='Only differences'
                    control={<Switch checked={onlyDifferences} onChange={(event) => setOnlyDifferences(event.target.checked)} />}
                    sx={{minHeight: 44, mr: 0}}
                />
            </Stack>
            <Box>
                <Stack direction='row' useFlexGap spacing={1} sx={{flexWrap: 'wrap'}}>
                    {roles.map((role) => <RoleButton key={role.id} role={role} users={usersPerRole[role.id] ?? 0} onEdit={() => onEdit(role)} />)}
                </Stack>
                <Typography variant='body2' sx={{mt: 1, color: 'textMuted'}}>
                    Select a role to change what it can do. Venue owners are not listed, because they can always do everything.
                </Typography>
            </Box>
            {rows.length > 0 ? (
                // Columns rather than a grid: the groups differ in length and would leave holes.
                <Box sx={{columnCount: {xs: 1, sm: 2, lg: 3}, columnGap: {xs: 1.5, md: 2}}}>
                    {PERMISSION_GROUPS.map((group) => {
                        const groupRows = rows.filter((row) => row.groupId === group.id);

                        return groupRows.length > 0 && <GroupCard key={group.id} group={group} rows={groupRows} roles={roles} />;
                    })}
                </Box>
            ) : (
                <Typography sx={{textAlign: 'center', py: 6, color: 'text.secondary'}}>
                    {search.trim() ? 'No permissions match your search.' : 'All roles have the same permissions.'}
                </Typography>
            )}
        </Stack>
    );
}

export default PermissionComparison;
