import React, {useCallback, useState} from 'react';
import {Box, Button, Checkbox, Collapse, Divider, Stack, Typography} from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import {alpha, useTheme} from '@mui/material/styles';

import type {PermissionGroupCardProps} from '@/modules/permissions/types';
import {deriveGroupSelectionStats} from '@/modules/permissions/utils/roleStats';
import {SectionCard} from '@/modules/permissions/styles/PermissionsPage.styles';
import {permissionGroupMeta, resolveGroupColor} from '@/modules/permissions/constants/roleCatalog';
import {PermissionAction} from '@/utils/permission';
import type {PermissionActionValue} from '@/utils/permission';
import {maskToChecked} from '@/modules/permissions/utils/roleMapper';

interface CrudActionRowDef {
    key: 'read' | 'create' | 'update' | 'delete';
    bit: PermissionActionValue;
    label: string;
}

const CRUD_ACTION_ROWS: readonly CrudActionRowDef[] = [
    {key: 'read', bit: PermissionAction.READ, label: 'Can view'},
    {key: 'create', bit: PermissionAction.CREATE, label: 'Can create'},
    {key: 'update', bit: PermissionAction.UPDATE, label: 'Can update'},
    {key: 'delete', bit: PermissionAction.DELETE, label: 'Can delete'},
];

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
    lockedActions = [],
    lockedHint,
    onToggleCrudAction,
    onToggleCrudAll,
    onToggleCapability,
    onToggleGroup,
}: PermissionGroupCardProps): React.JSX.Element {
    const theme = useTheme();
    const meta = permissionGroupMeta[groupId];
    const groupColor = resolveGroupColor(theme, meta.color);
    const hasLockedActions = lockedActions.length > 0;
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
                            transform: open ? 'none' : 'rotate(-90deg)',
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
                        slotProps={{input: {'aria-label': `Select all ${meta.label} permissions`, 'aria-checked': partial ? 'mixed' : undefined}}}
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
                    {hasLockedActions && lockedHint && (
                        <Stack direction='row' spacing={1} sx={{alignItems: 'center', px: 2, py: 1, color: 'text.secondary'}}>
                            <LockOutlined sx={{fontSize: 16}} />
                            <Typography variant='caption'>{lockedHint}</Typography>
                        </Stack>
                    )}
                    {/* CRUD resource rows — one full-width labeled row per action */}
                    {crudRows.map((row, rowIndex) => {
                        const mask = permissions[row.key] ?? 0;
                        const checked = maskToChecked(mask);
                        const hasSelection = mask > 0;
                        const showResourceHeading = crudRows.length > 1;

                        return (
                            <Box key={row.key} data-testid={`crud-row-${row.key}`}>
                                {showResourceHeading && (
                                    <Box sx={{px: 2, pt: rowIndex === 0 ? 1.25 : 1, pb: 0.5}}>
                                        <Typography variant='body2' sx={{fontWeight: 600, color: 'text.primary'}}>
                                            {row.name}
                                        </Typography>
                                        <Typography variant='caption' sx={{color: 'text.disabled'}}>
                                            {row.description}
                                        </Typography>
                                    </Box>
                                )}

                                <Stack
                                    divider={<Divider sx={{borderColor: 'divider'}} />}
                                    spacing={0}
                                    role='group'
                                    aria-label={`${row.name} actions`}
                                    data-testid={`crud-actions-${row.key}`}
                                >
                                    {CRUD_ACTION_ROWS.map((actionRow) => {
                                        const isChecked = checked[actionRow.key];
                                        const isDisabled = isSubmitting || lockedActions.includes(actionRow.bit);

                                        return (
                                            <Box
                                                key={actionRow.key}
                                                component='label'
                                                data-testid={`crud-action-row-${row.key}-${actionRow.key}`}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: 1.5,
                                                    width: '100%',
                                                    minHeight: 44,
                                                    px: 2,
                                                    py: 0.75,
                                                    cursor: isDisabled ? 'default' : 'pointer',
                                                    bgcolor: isChecked ? alpha(groupColor, 0.08) : (hasSelection ? alpha(groupColor, 0.03) : undefined),
                                                    transition: 'background-color 0.2s ease',
                                                    '&:hover': {bgcolor: isDisabled ? undefined : (isChecked ? alpha(groupColor, 0.12) : 'action.hover')},
                                                }}
                                            >
                                                <Typography
                                                    variant='body2'
                                                    sx={{fontWeight: 500, color: lockedActions.includes(actionRow.bit) ? 'text.secondary' : 'text.primary', flex: 1, minWidth: 0}}
                                                >
                                                    {actionRow.label}
                                                </Typography>
                                                <Checkbox
                                                    size='small'
                                                    checked={isChecked}
                                                    disabled={isDisabled}
                                                    onChange={() => onToggleCrudAction(row.key, actionRow.bit)}
                                                    slotProps={{
                                                        input: {
                                                            'aria-label': `Toggle ${actionRow.label} on ${row.name}`,
                                                        },
                                                    }}
                                                    data-testid={`crud-action-${row.key}-${actionRow.key}`}
                                                    sx={{
                                                        p: 0.5,
                                                        flexShrink: 0,
                                                        color: alpha(groupColor, 0.6),
                                                        '&.Mui-checked': {color: groupColor},
                                                    }}
                                                />
                                            </Box>
                                        );
                                    })}

                                    {!hasLockedActions && (
                                        <Box
                                            component='label'
                                            data-testid={`crud-action-row-${row.key}-all`}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                gap: 1.5,
                                                width: '100%',
                                                minHeight: 44,
                                                px: 2,
                                                py: 0.75,
                                                cursor: isSubmitting ? 'default' : 'pointer',
                                                bgcolor: mask === PermissionAction.ALL ? alpha(groupColor, 0.1) : (hasSelection ? alpha(groupColor, 0.03) : undefined),
                                                transition: 'background-color 0.2s ease',
                                                '&:hover': {bgcolor: isSubmitting ? undefined : (mask === PermissionAction.ALL ? alpha(groupColor, 0.14) : 'action.hover')},
                                            }}
                                        >
                                            <Typography
                                                variant='body2'
                                                sx={{fontWeight: 600, color: 'text.primary', flex: 1, minWidth: 0}}
                                            >
                                                Can do all
                                            </Typography>
                                            <Checkbox
                                                size='small'
                                                checked={mask === PermissionAction.ALL}
                                                indeterminate={mask > 0 && mask < PermissionAction.ALL}
                                                disabled={isSubmitting}
                                                onChange={() => onToggleCrudAll(row.key)}
                                                slotProps={{input: {'aria-label': `Toggle Can do all on ${row.name}`, 'aria-checked': mask > 0 && mask < PermissionAction.ALL ? 'mixed' : undefined}}}
                                                data-testid={`crud-all-${row.key}`}
                                                sx={{
                                                    p: 0.5,
                                                    flexShrink: 0,
                                                    color: alpha(groupColor, 0.6),
                                                    '&.Mui-checked': {color: groupColor},
                                                    '&.Mui-indeterminate': {color: groupColor},
                                                }}
                                            />
                                        </Box>
                                    )}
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
                                        minHeight: 44,
                                        cursor: isSubmitting ? 'default' : 'pointer',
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
                                            p: 0.5,
                                            flexShrink: 0,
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
