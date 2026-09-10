import React from 'react';
import {Box, Checkbox, Divider, Stack, Typography} from '@mui/material';

import type {PermissionGroupCardProps} from '@/modules/permissions/types';
import {SectionCard} from '@/modules/permissions/styles/PermissionsPage.styles';

/**
 * Permission group panel inside the role form — master checkbox (indeterminate
 * when partially selected) plus one row per permission.
 */
function PermissionGroupCard({
    label,
    permissions,
    checkedIds,
    isSubmitting = false,
    onTogglePermission,
    onToggleGroup,
}: PermissionGroupCardProps): React.JSX.Element {
    const selectedCount = permissions.filter((permission) => checkedIds.includes(permission.id)).length;
    const total = permissions.length;
    const allChecked = total > 0 && selectedCount === total;
    const partial = selectedCount > 0 && !allChecked;

    return (
        <SectionCard sx={{height: '100%'}}>
            {/* Header — group master checkbox */}
            <Box
                data-testid={`group-toggle-${label.toLowerCase()}`}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    px: 2,
                    py: 1,
                    bgcolor: 'backgroundInput',
                }}
            >
                <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0}}>
                    <Checkbox
                        size='small'
                        checked={allChecked}
                        indeterminate={partial}
                        disabled={isSubmitting}
                        onChange={onToggleGroup}
                        aria-label={`Select all ${label} permissions`}
                    />
                    <Typography variant='subtitle2' sx={{fontWeight: 600, color: 'text.primary'}}>
                        {label}
                    </Typography>
                </Box>
                <Typography variant='caption' color='text.disabled' data-testid={`group-count-${label.toLowerCase()}`}>
                    {selectedCount} of {total} selected
                </Typography>
            </Box>

            {/* Permission rows */}
            <Stack divider={<Divider sx={{borderColor: 'divider'}} />} spacing={0}>
                {permissions.map((permission) => {
                    const checked = checkedIds.includes(permission.id);

                    return (
                        <Box key={permission.id} sx={{px: 2, py: 0.5}}>
                            <Box
                                component='label'
                                data-testid={`perm-toggle-${permission.id}`}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'flex-start',
                                    justifyContent: 'space-between',
                                    gap: 1.5,
                                    cursor: 'pointer',
                                    width: '100%',
                                }}
                            >
                                <Box sx={{minWidth: 0, flex: 1}}>
                                    <Typography variant='body2' sx={{fontWeight: 500, color: 'text.primary'}}>
                                        {permission.name}
                                    </Typography>
                                    <Typography variant='caption' color='textMuted'>
                                        {permission.description}
                                    </Typography>
                                </Box>
                                <Checkbox
                                    size='small'
                                    checked={checked}
                                    disabled={isSubmitting}
                                    onChange={() => onTogglePermission(permission.id)}
                                    aria-label={`Toggle ${permission.name}`}
                                />
                            </Box>
                        </Box>
                    );
                })}
            </Stack>
        </SectionCard>
    );
}

export default PermissionGroupCard;
