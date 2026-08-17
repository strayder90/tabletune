import React, {useMemo, useState} from 'react';
import {Box, CircularProgress, InputAdornment, Stack, TextField, Typography, useTheme} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

import type {Permission, PermissionDefinition} from '@/types/firestore';
import {DEFAULT_PERMISSIONS_CATALOG, PERMISSION_GROUPS} from '@/modules/permissions/constants/roleCatalog';
import {filterPermissionsBySearch} from '@/modules/permissions/utils/roleStats';
import type {PermissionCatalogTabProps} from '@/modules/permissions/types';
import {SectionCard, searchFieldSx} from '@/modules/permissions/styles/PermissionsPage.styles';

interface DisplayPermission {
    id: string;
    name: string;
    description: string;
    groupId: string;
}

/**
 * Normalizes Firestore permissions and the constants fallback to one shape.
 */
function toDisplayPermission(permission: Permission | PermissionDefinition): DisplayPermission {
    return {
        id: permission.id,
        name: permission.name,
        description: permission.description,
        groupId: permission.groupId,
    };
}

/**
 * Read-only permission catalog grouped by `PERMISSION_GROUPS`.
 *
 * Falls back to the shipped `DEFAULT_PERMISSIONS_CATALOG` when Firestore has
 * not seeded yet, so the tab is never blank. Search filters across groups.
 */
function PermissionCatalogTab({permissions, isLoading = false}: PermissionCatalogTabProps): React.JSX.Element {
    const theme = useTheme();
    const [search, setSearch] = useState('');

    const source: DisplayPermission[] = useMemo(() => {
        const items: (Permission | PermissionDefinition)[] =
            permissions && permissions.length > 0 ? permissions : DEFAULT_PERMISSIONS_CATALOG;

        return items.map(toDisplayPermission);
    }, [permissions]);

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
                                <Typography
                                    variant='caption'
                                    data-testid={`perm-id-${permission.id}`}
                                    sx={{
                                        display: 'block',
                                        mt: 0.25,
                                        color: 'text.disabled',
                                        fontFamily: 'monospace',
                                        fontSize: '0.65rem',
                                    }}
                                >
                                    {permission.id}
                                </Typography>
                            </Box>
                        ))}
                    </Stack>
                </SectionCard>
            ))}
        </Stack>
    );
}

export default PermissionCatalogTab;
