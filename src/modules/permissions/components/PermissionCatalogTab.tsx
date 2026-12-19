import React, {useMemo, useState} from 'react';
import {Box, Chip, CircularProgress, InputAdornment, Stack, TextField, Typography, useTheme} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';

import type {PermissionKind} from '@/types/firestore';
import {DEFAULT_PERMISSIONS_CATALOG, PERMISSION_GROUPS} from '@/modules/permissions/constants/roleCatalog';
import {filterPermissionsBySearch} from '@/modules/permissions/utils/roleStats';
import type {PermissionCatalogTabProps} from '@/modules/permissions/types';
import {SectionCard} from '@/modules/permissions/styles/PermissionsPage.styles';
import {searchFieldStyles as searchFieldSx} from '@utils/mui/searchFieldStyles';
import {renderClearSearchAdornment} from '@utils/mui/clearSearchAdornment';

interface DisplayPermission {
    id: string;
    name: string;
    description: string;
    groupId: string;
    type: PermissionKind;
    actions?: readonly number[];
}

const ACTION_CHIP_LABELS: Record<number, {label: string; title: string}> = {
    1: {label: 'R', title: 'Read'},
    2: {label: 'C', title: 'Create'},
    4: {label: 'U', title: 'Update'},
    8: {label: 'D', title: 'Delete'},
};

/**
 * Normalizes a catalog definition to the display row shape.
 */
function toDisplayPermission(permission: (typeof DEFAULT_PERMISSIONS_CATALOG)[number]): DisplayPermission {
    return {
        id: permission.id,
        name: permission.name,
        description: permission.description,
        groupId: permission.groupId,
        type: permission.type,
        actions: permission.actions,
    };
}

/**
 * Read-only permission catalog grouped by `PERMISSION_GROUPS`.
 *
 * The catalog is authoritative SHIPPED data (`DEFAULT_PERMISSIONS_CATALOG`),
 * so the tab renders from the constant (never blank, never polluted by stale
 * Firestore docs awaiting migration pruning). Search filters across groups.
 * CRUD resources render an `[R][C][U][D]` operation-chip strip; capabilities
 * render a single enabled-flag chip.
 */
function PermissionCatalogTab({isLoading = false}: PermissionCatalogTabProps): React.JSX.Element {
    const theme = useTheme();
    const [search, setSearch] = useState('');

    const source: DisplayPermission[] = useMemo(
        () => DEFAULT_PERMISSIONS_CATALOG.map(toDisplayPermission),
        []
    );

    const filtered = useMemo(() => filterPermissionsBySearch(source, search), [source, search]);

    const groups = useMemo(
        () =>
            PERMISSION_GROUPS.map((group) => {
                const groupPermissions = filtered.filter((p) => p.groupId === group.id);

                return {...group, permissions: groupPermissions};
            }).filter((group) => group.permissions.length > 0),
        [filtered]
    );

    const inputSx = searchFieldSx(theme);

    return (
        <Stack spacing={1.5}>
            <TextField
                size='small'
                placeholder='Search permissions...'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label='Search permissions'
                data-testid='permissions-search'
                sx={{width: {xs: '100%', sm: 300}, ...inputSx}}
                slotProps={{
                    input: {
                        startAdornment: (
                            <InputAdornment position='start'>
                                <SearchRoundedIcon sx={{fontSize: '18px', color: theme.palette.textMuted, mr: 1.5}} />
                            </InputAdornment>
                        ),
                        endAdornment: renderClearSearchAdornment(search, setSearch, theme),
                    },
                }}
            />

            {isLoading && (
                <Box sx={{display: 'flex', justifyContent: 'center', py: 4}}>
                    <CircularProgress size={32} sx={{color: 'primary.main'}} />
                </Box>
            )}

            {!isLoading && search.trim() && groups.length === 0 && (
                <Typography variant='body1' color='text.secondary' sx={{textAlign: 'center', py: 6}}>
                    No permissions match your search.
                </Typography>
            )}

            {!isLoading && groups.map((group) => (
                <SectionCard key={group.id}>
                    <Box
                        sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 1,
                            px: 2,
                            py: 1.25,
                            bgcolor: 'backgroundInput',
                        }}
                    >
                        <Typography variant='subtitle2' sx={{fontWeight: 600, color: 'text.primary'}}>
                            {group.label}
                        </Typography>
                        <Typography variant='caption' color='text.disabled' data-testid={`perm-group-count-${group.id}`}>
                            {group.permissions.length} permissions
                        </Typography>
                    </Box>
                    <Stack divider={<Box component='hr' sx={{border: 'none', borderTop: '1px solid', borderColor: 'divider', m: 0}} />} spacing={0}>
                        {group.permissions.map((permission) => (
                            <Box key={permission.id} sx={{px: 2, py: 1}} data-testid={`perm-row-${permission.id}`}>
                                <Typography variant='body2' sx={{fontWeight: 500, color: 'text.primary'}}>
                                    {permission.name}
                                </Typography>
                                <Typography variant='caption' color='textMuted'>
                                    {permission.description}
                                </Typography>

                                {permission.type === 'crud' && (
                                    <Stack direction='row' spacing={0.5} sx={{mt: 0.75, alignItems: 'center'}}>
                                        {(permission.actions ?? []).map((action) => {
                                            const chip = ACTION_CHIP_LABELS[action];

                                            if (!chip) {
                                                return null;
                                            }

                                            return (
                                                <Chip
                                                    key={action}
                                                    size='small'
                                                    label={chip.label}
                                                    title={chip.title}
                                                    aria-label={chip.title}
                                                    data-testid={`perm-chip-${permission.id}-${chip.label.toLowerCase()}`}
                                                    sx={{
                                                        height: 22,
                                                        minWidth: 22,
                                                        fontWeight: 700,
                                                        fontSize: '0.68rem',
                                                        bgcolor: theme.palette.backgroundInput,
                                                        border: '1px solid',
                                                        borderColor: theme.palette.borderPrimary,
                                                        color: 'text.secondary',
                                                        '& .MuiChip-label': {px: 0.75},
                                                    }}
                                                />
                                            );
                                        })}
                                    </Stack>
                                )}

                                {permission.type === 'capability' && (
                                    <Chip
                                        size='small'
                                        icon={<CheckCircleRoundedIcon sx={{fontSize: 14, color: 'success.main'}} />}
                                        label='Flag'
                                        title='Capability flag'
                                        data-testid={`perm-flag-${permission.id}`}
                                        sx={{
                                            mt: 0.75,
                                            height: 22,
                                            fontWeight: 600,
                                            fontSize: '0.68rem',
                                            bgcolor: theme.palette.backgroundInput,
                                            border: '1px solid',
                                            borderColor: theme.palette.borderPrimary,
                                            color: 'text.secondary',
                                            '& .MuiChip-label': {px: 1},
                                        }}
                                    />
                                )}
                            </Box>
                        ))}
                    </Stack>
                </SectionCard>
            ))}
        </Stack>
    );
}

export default PermissionCatalogTab;
