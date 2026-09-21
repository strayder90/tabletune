import React, {useCallback, useState} from 'react';
import {Box, Button, Checkbox, Collapse, Divider, Stack, Tooltip, Typography} from '@mui/material';
import {ExpandMoreRounded} from '@mui/icons-material';
import {alpha, useTheme} from '@mui/material/styles';

import type {PermissionGroupCardProps} from '@/modules/permissions/types';
import {deriveGroupSelectionStats} from '@/modules/permissions/utils/roleStats';
import {SectionCard} from '@/modules/permissions/styles/PermissionsPage.styles';
import {permissionGroupMeta, resolveGroupColor} from '@/modules/permissions/constants/roleCatalog';
import {CRUD_ACTION_BITS} from '@/utils/permission';
import {maskToChecked} from '@/modules/permissions/utils/roleMapper';
import type {CrudCheckedState} from '@/modules/permissions/utils/roleMapper';

const ACTION_LABELS: Record<number, string> = {
    1: 'Read',
    2: 'Create',
    4: 'Update',
    8: 'Delete',
};

const ACTION_KEY_BY_BIT: Record<number, keyof CrudCheckedState> = {
    1: 'read',
    2: 'create',
    4: 'update',
    8: 'delete',
};

/**
 * Permission group panel inside the role edit dialog — collapsible section
 * with an icon-tinted header, master checkbox, CRUD resource rows (one
 * checkbox per action + an All toggle + the numeric mask caption) and
 * capability flag rows (single checkboxes).
 */
function PermissionGroupCard({
    groupId,
    crudRows,
    capRows,
    permissions,
    capabilities,
    isSubmitting = false,
    defaultOpen = false,
    onToggleCrudAction,
    onToggleCrudAll,
    onToggleCapability,
    onToggleGroup,
}: PermissionGroupCardProps): React.JSX.Element {
    const theme = useTheme();
    const meta = permissionGroupMeta[groupId];
    const groupColor = resolveGroupColor(theme, meta.color);
    const {selectedCount, totalCount, allChecked, partial} = deriveGroupSelectionStats(
        permissions,
        capabilities,
        crudRows,
        capRows
    );

    const [open, setOpen] = useState<boolean>(defaultOpen);

    const toggleOpen = useCallback(() => {
        setOpen((prev) => !prev);
    }, []);

    const regionId = `group-${groupId}-content`;
    const headerAriaLabel = `${meta.label} permissions, ${selectedCount} selected`;

    return (
        <SectionCard data-testid={`group-card-${groupId}`}>
            {/* Header — collapse toggle + master checkbox */}
            <Box
                data-testid={`group-toggle-${groupId}`}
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
                        data-testid={`group-count-${groupId}`}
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
                    data-testid={`group-master-${groupId}`}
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
                        slotProps={{input: {'aria-label': `Select all ${meta.label} permissions`}}}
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

                <Stack divider={<Divider sx={{borderColor: 'divider'}} />} spacing={0}>
                    {/* CRUD resource rows — one checkbox per action + All toggle */}
                    {crudRows.map((row) => {
                        const mask = permissions[row.key] ?? 0;
                        const checked = maskToChecked(mask);

                        return (
                            <Box
                                key={row.key}
                                data-testid={`crud-row-${row.key}`}
                                sx={{
                                    px: 2,
                                    py: 1,
                                    bgcolor: mask > 0 ? alpha(groupColor, 0.06) : undefined,
                                    transition: 'background-color 0.2s ease',
                                    '&:hover': {bgcolor: mask > 0 ? undefined : 'action.hover'},
                                }}
                            >
                                <Stack
                                    direction={{xs: 'column', sm: 'row'}}
                                    spacing={0.5}
                                    sx={{alignItems: {xs: 'flex-start', sm: 'center'}, justifyContent: 'space-between', width: '100%'}}
                                >
                                    <Box sx={{minWidth: 0, flex: 1}}>
                                        <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                            {row.name}
                                        </Typography>
                                        <Typography variant='caption' sx={{color: 'text.disabled'}}>
                                            {row.description}
                                        </Typography>
                                    </Box>

                                    <Box
                                        sx={{display: 'flex', alignItems: 'center', gap: 0.25, flexShrink: 0}}
                                        role='group'
                                        aria-label={`${row.name} actions`}
                                    >
                                        {CRUD_ACTION_BITS.map((action) => (
                                            <Tooltip key={action} title={ACTION_LABELS[action]} arrow>
                                                <Checkbox
                                                    size='small'
                                                    checked={checked[ACTION_KEY_BY_BIT[action]]}
                                                    disabled={isSubmitting}
                                                    onChange={() => onToggleCrudAction(row.key, action)}
                                                    slotProps={{
                                                        input: {
                                                            'aria-label': `Toggle ${ACTION_LABELS[action]} on ${row.name}`,
                                                        },
                                                    }}
                                                    data-testid={`crud-action-${row.key}-${ACTION_KEY_BY_BIT[action]}`}
                                                    sx={{
                                                        color: alpha(groupColor, 0.6),
                                                        '&.Mui-checked': {color: groupColor},
                                                    }}
                                                />
                                            </Tooltip>
                                        ))}
                                        <Tooltip title='Toggle all actions' arrow>
                                            <Checkbox
                                                size='small'
                                                checked={mask === 15}
                                                indeterminate={mask > 0 && mask < 15}
                                                disabled={isSubmitting}
                                                onChange={() => onToggleCrudAll(row.key)}
                                                slotProps={{input: {'aria-label': `Toggle all actions on ${row.name}`}}}
                                                data-testid={`crud-all-${row.key}`}
                                                sx={{
                                                    color: alpha(groupColor, 0.6),
                                                    '&.Mui-checked': {color: groupColor},
                                                    '&.Mui-indeterminate': {color: groupColor},
                                                    ml: 0.5,
                                                }}
                                            />
                                        </Tooltip>
                                        <Typography
                                            variant='caption'
                                            data-testid={`crud-mask-${row.key}`}
                                            sx={{
                                                ml: 0.5,
                                                minWidth: 20,
                                                textAlign: 'right',
                                                color: 'text.disabled',
                                                fontFamily: 'monospace',
                                                fontSize: '0.65rem',
                                            }}
                                        >
                                            = {mask}
                                        </Typography>
                                    </Box>
                                </Stack>
                            </Box>
                        );
                    })}

                    {/* Capability flag rows — single checkboxes */}
                    {capRows.map((row) => {
                        const checked = capabilities[row.key] === true;

                        return (
                            <Box
                                key={row.key}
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
                                    data-testid={`cap-toggle-${row.key}`}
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
                                            {row.name}
                                        </Typography>
                                        <Typography variant='caption' sx={{color: 'text.disabled'}}>
                                            {row.description}
                                        </Typography>
                                    </Box>
                                    <Checkbox
                                        size='small'
                                        checked={checked}
                                        disabled={isSubmitting}
                                        onChange={() => onToggleCapability(row.key)}
                                        slotProps={{input: {'aria-label': `Toggle ${row.name}`}}}
                                        data-testid={`cap-check-${row.key}`}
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
