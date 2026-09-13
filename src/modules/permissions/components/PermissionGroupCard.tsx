import React, {useCallback, useState} from 'react';
import {Box, Button, Checkbox, Collapse, Divider, Stack, Typography} from '@mui/material';
import {ExpandMoreRounded} from '@mui/icons-material';
import {alpha, useTheme} from '@mui/material/styles';

import type {PermissionGroupCardProps} from '@/modules/permissions/types';
import {deriveGroupSelectionStats} from '@/modules/permissions/utils/roleStats';
import {SectionCard} from '@/modules/permissions/styles/PermissionsPage.styles';
import {permissionGroupMeta, resolveGroupColor} from '@/modules/permissions/constants/roleCatalog';

/**
 * Permission group panel inside the role form — collapsible section with an
 * icon-tinted header, master checkbox, and individual permission rows.
 */
function PermissionGroupCard({
    groupId,
    label,
    permissions,
    checkedIds,
    isSubmitting = false,
    defaultOpen = false,
    onTogglePermission,
    onToggleGroup,
}: PermissionGroupCardProps): React.JSX.Element {
    const theme = useTheme();
    const meta = permissionGroupMeta[groupId];
    const groupColor = resolveGroupColor(theme, meta.color);
    const {selectedCount, totalCount, allChecked, partial} = deriveGroupSelectionStats(checkedIds, permissions);

    const [open, setOpen] = useState<boolean>(defaultOpen);

    const toggleOpen = useCallback(() => {
        setOpen((prev) => !prev);
    }, []);

    const regionId = `group-${groupId}-content`;
    const headerAriaLabel = `${label} permissions, ${selectedCount} selected`;

    return (
        <SectionCard data-testid={`group-card-${groupId}`}>
            {/* Header — collapse toggle + master checkbox */}
            <Box
                data-testid={`group-toggle-${label.toLowerCase()}`}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0,
                    bgcolor: 'backgroundSurfaceLight',
                }}
            >
                <Button
                    fullWidth
                    disableRipple
                    disableElevation
                    onClick={toggleOpen}
                    aria-expanded={open}
                    aria-controls={regionId}
                    aria-label={headerAriaLabel}
                    data-testid={`group-collapse-${groupId}`}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        justifyContent: 'flex-start',
                        px: 2,
                        py: 1.25,
                        minHeight: 'auto',
                        borderRadius: 0,
                        color: 'text.primary',
                        textTransform: 'none',
                        fontWeight: 400,
                        fontSize: 'inherit',
                        letterSpacing: 'inherit',
                        lineHeight: 'inherit',
                        flex: 1,
                        minWidth: 0,
                        textAlign: 'left',
                        '&:hover': {bgcolor: 'action.hover'},
                    }}
                >
                    <Box
                        sx={{
                            width: 36,
                            height: 36,
                            borderRadius: 2,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            bgcolor: alpha(groupColor, 0.16),
                            flexShrink: 0,
                        }}
                        data-testid={`group-icon-${groupId}`}
                    >
                        <meta.icon sx={{fontSize: 20, color: groupColor}} />
                    </Box>
                    <Typography variant='subtitle2' sx={{fontWeight: 600, color: 'text.primary', minWidth: 0}}>
                        {meta.label}
                    </Typography>
                    <Box sx={{flex: 1}} />
                    <Typography
                        variant='caption'
                        sx={{color: selectedCount > 0 ? groupColor : 'textMuted', flexShrink: 0}}
                        data-testid={`group-count-${label.toLowerCase()}`}
                    >
                        {selectedCount} / {totalCount}
                    </Typography>
                    <ExpandMoreRounded
                        sx={{
                            fontSize: 20,
                            color: 'text.disabled',
                            transform: open ? 'rotate(180deg)' : 'none',
                            transition: theme.transitions.create('transform', {
                                duration: theme.transitions.duration.shortest,
                            }),
                            flexShrink: 0,
                        }}
                    />
                </Button>

                <Box
                    data-testid={`group-master-${label.toLowerCase()}`}
                    sx={{
                        pl: 0,
                        pr: 1.5,
                        py: 1.25,
                        display: 'flex',
                        alignItems: 'center',
                        flexShrink: 0,
                    }}
                >
                    <Checkbox
                        size='small'
                        checked={allChecked}
                        indeterminate={partial}
                        disabled={isSubmitting}
                        onChange={onToggleGroup}
                        slotProps={{input: {'aria-label': `Select all ${label} permissions`}}}
                        sx={{
                            color: alpha(groupColor, 0.6),
                            '&.Mui-checked': {color: groupColor},
                            '&.Mui-indeterminate': {color: groupColor},
                        }}
                    />
                </Box>
            </Box>

            <Collapse in={open} id={regionId} data-testid={`group-collapse-region-${groupId}`}>
                <Divider sx={{borderColor: 'divider'}} />

                {/* Permission rows */}
                <Stack divider={<Divider sx={{borderColor: 'divider'}} />} spacing={0}>
                    {permissions.map((permission) => {
                        const checked = checkedIds.includes(permission.id);

                        return (
                            <Box
                                key={permission.id}
                                sx={{
                                    px: 2,
                                    py: 0.75,
                                    bgcolor: checked ? alpha(groupColor, 0.08) : undefined,
                                    transition: 'background-color 0.2s ease',
                                    '&:hover': {bgcolor: checked ? undefined : 'action.hover'},
                                }}
                            >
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
                                        <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                            {permission.name}
                                        </Typography>
                                        <Typography variant='caption' sx={{color:'text.disabled'}}>
                                            {permission.description}
                                        </Typography>
                                    </Box>
                                    <Checkbox
                                        size='small'
                                        checked={checked}
                                        disabled={isSubmitting}
                                        onChange={() => onTogglePermission(permission.id)}
                                        slotProps={{input: {'aria-label': `Toggle ${permission.name}`}}}
                                        sx={{
                                            color: alpha(groupColor, 0.6),
                                            '&.Mui-checked': {color: groupColor},
                                        }}
                                    />
                                </Box>
                            </Box>
                        );
                    })}
                </Stack>
            </Collapse>
        </SectionCard>
    );
}

export default PermissionGroupCard;
