import React from 'react';
import type {ComponentType} from 'react';
import {Box, Card, CardActionArea, CardContent, Typography, useTheme} from '@mui/material';
import type {SvgIconProps, Theme} from '@mui/material';
import {
    AdminPanelSettings,
    ChevronRight,
    PeopleOutlined,
    Person,
    StarOutlined,
    TableRestaurant,
} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import type {Role} from '@/types/firestore';
import type {RoleCardProps} from '@/modules/permissions/types';
import {DEFAULT_ROLE_KIND_LABELS} from '@/modules/permissions/constants/roleCatalog';
import {countRoleActions} from '@/modules/permissions/utils/roleStats';

/**
 * Role accent color map — uses the augmented theme palette role tokens
 * (never hardcoded hex). Roles created by the organization fall back to
 * `secondary.main`. Keyed on the seeded default `kind` (org-scoped), never on
 * role names or global/system ids.
 */
function getRoleColor(role: Role, theme: Theme): string {
    switch (role.kind) {
        case 'manager':
            return theme.palette.roleManager;
        case 'hostess':
            return theme.palette.roleHostess;
        case 'staff':
            return theme.palette.roleStaff;
        default:
            return theme.palette.secondary.main;
    }
}

function getRoleIcon(role: Role): ComponentType<SvgIconProps> {
    switch (role.kind) {
        case 'manager':
            return AdminPanelSettings;
        case 'hostess':
            return Person;
        case 'staff':
            return TableRestaurant;
        default:
            return StarOutlined;
    }
}

/**
 * Role summary card — the whole card is clickable (CardActionArea) and opens
 * the edit dialog. Shows icon chip, DEFAULT/CUSTOM badge, name, description,
 * permission count and assigned-user count.
 */
function RoleCard({role, assignedCount, totalActions, onEdit}: RoleCardProps): React.JSX.Element {
    const theme = useTheme();
    const accent = getRoleColor(role, theme);
    const Icon = getRoleIcon(role);
    const isDefault = role.kind !== undefined;
    const subtitle = role.kind ? DEFAULT_ROLE_KIND_LABELS[role.kind] : 'Custom Role';
    const actionCount = countRoleActions(role);

    return (
        <Card
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                transition: 'border-color 0.2s, box-shadow 0.2s',
                '&:hover': {
                    borderColor: 'primary.main',
                    boxShadow: `0 4px 20px ${alpha(theme.palette.primary.main, 0.15)}`,
                },
            }}
        >
            <CardActionArea
                onClick={() => onEdit(role)}
                data-testid={`role-card-${role.id}`}
                sx={{display: 'block'}}
            >
                <CardContent sx={{p: 2, '&:last-child': {pb: 2}}}>
                    {/* Header: icon chip + type badge + chevron */}
                    <Box sx={{display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1}}>
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0}}>
                            <Box
                                aria-hidden
                                sx={{
                                    width: 48,
                                    height: 48,
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                    backgroundColor: alpha(accent, 0.12),
                                }}
                            >
                                <Icon aria-hidden sx={{fontSize: 24, color: accent}} />
                            </Box>
                            <Box sx={{minWidth: 0}}>
                                <Typography
                                    variant='h6'
                                    data-testid={`role-name-${role.id}`}
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '1rem',
                                        color: 'text.primary',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {role.name}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    color='text.secondary'
                                    sx={{
                                        display: 'block',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {subtitle}
                                </Typography>
                            </Box>
                        </Box>
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0}}>
                            <Box
                                sx={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    px: 1,
                                    py: 0.25,
                                    borderRadius: 1,
                                    backgroundColor: alpha(accent, 0.12),
                                }}
                            >
                                <Box aria-hidden sx={{width: 6, height: 6, borderRadius: '50%', bgcolor: accent}} />
                                <Typography
                                    variant='caption'
                                    data-testid={`role-type-${role.id}`}
                                    sx={{
                                        fontWeight: 600,
                                        fontSize: '0.62rem',
                                        lineHeight: 1.5,
                                        textTransform: 'uppercase',
                                        color: accent,
                                    }}
                                >
                                    {isDefault ? 'DEFAULT' : 'CUSTOM'}
                                </Typography>
                            </Box>
                            <ChevronRight sx={{color: 'text.disabled', fontSize: 20, mt: 0.25}} />
                        </Box>
                    </Box>

                    {/* Description — 2-line clamp */}
                    <Typography
                        variant='body2'
                        color='textMuted'
                        sx={{
                            mt: 1.5,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            minHeight: '2.5em',
                        }}
                    >
                        {role.description}
                    </Typography>

                    {/* Footer */}
                    <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5}}>
                        <Typography
                            variant='caption'
                            color='text.disabled'
                            data-testid={`role-actions-${role.id}`}
                        >
                            {actionCount} of {totalActions} actions
                        </Typography>
                        <Box sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                            <PeopleOutlined sx={{fontSize: 14, color: 'text.disabled'}} />
                            <Typography variant='caption' color='text.disabled' data-testid={`role-users-${role.id}`}>
                                {assignedCount} {assignedCount === 1 ? 'user' : 'users'}
                            </Typography>
                        </Box>
                    </Box>
                </CardContent>
            </CardActionArea>
        </Card>
    );
}

export default RoleCard;
