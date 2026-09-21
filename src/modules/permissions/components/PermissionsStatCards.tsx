import React from 'react';
import type {ComponentType} from 'react';
import {Box, Grid, Stack, Typography, useTheme} from '@mui/material';
import type {SvgIconProps} from '@mui/material';
import {Apps, Groups, ShieldOutlined, VerifiedUser} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

import {StatCardTile} from '@/modules/permissions/styles/PermissionsPage.styles';
import type {StatCardsProps} from '@/modules/permissions/types';

type StatKey = 'totalRoles' | 'defaultRoles' | 'customRoles' | 'totalPermissions';

interface StatConfig {
    key: StatKey;
    label: string;
    description: string;
    icon: ComponentType<SvgIconProps>;
    accent: string;
}

/**
 * Non-interactive summary tiles for the Roles & Permissions page.
 *
 * Configs mirror the DashboardStatCard pattern: accent left bar (3px),
 * icon chip tinted with `alpha(accent, 0.12)`, and single-line ellipsis
 * label/value/description.
 */
function PermissionsStatCards({stats, isLoading = false}: StatCardsProps): React.JSX.Element {
    const theme = useTheme();

    const configs: StatConfig[] = [
        {
            key: 'totalRoles',
            label: 'Total Roles',
            description: 'All roles in your venue',
            icon: Groups,
            accent: theme.palette.primary.main,
        },
        {
            key: 'defaultRoles',
            label: 'Default Roles',
            description: 'Manager · Hostess · Staff',
            icon: VerifiedUser,
            accent: theme.palette.success.main,
        },
        {
            key: 'customRoles',
            label: 'Custom Roles',
            description: 'Created by your team',
            icon: Apps,
            accent: theme.palette.secondary.main,
        },
        {
            key: 'totalPermissions',
            label: 'Permissions',
            description: 'Across all roles',
            icon: ShieldOutlined,
            accent: theme.palette.warning.main,
        },
    ];

    return (
        <Grid container spacing={{xs: 0.75, md: 1.5}}>
            {configs.map((config) => (
                <Grid key={config.key} size={{xs: 6, md: 3}}>
                    <StatCardTile>
                        <Box
                            aria-hidden
                            sx={{
                                position: 'absolute',
                                left: 0,
                                top: 10,
                                bottom: 10,
                                width: 3,
                                borderRadius: '999px',
                                backgroundColor: config.accent,
                            }}
                        />
                        <Stack direction='row' spacing={1} sx={{alignItems: 'center', height: '100%', minWidth: 0}}>
                            <Stack spacing={1} sx={{flex: 1, minWidth: 0, height: '100%', justifyContent: 'space-between'}}>
                                <Typography
                                    variant='body2'
                                    title={config.label}
                                    sx={{
                                        color: 'text.disabled',
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {config.label}
                                </Typography>
                                <Typography
                                    variant='h4'
                                    data-testid={`stat-${config.key}`}
                                    sx={{
                                        color: 'text.primary',
                                        fontWeight: 700,
                                        fontSize: {xs: '1.5rem', sm: '2.125rem'},
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {isLoading ? '—' : stats[config.key]}
                                </Typography>
                                <Typography
                                    variant='caption'
                                    title={config.description}
                                    sx={{
                                        color: 'text.secondary',
                                        minWidth: 0,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {config.description}
                                </Typography>
                            </Stack>
                            <Box
                                aria-hidden
                                sx={{
                                    width: {xs: 28, sm: 40},
                                    height: {xs: 28, sm: 40},
                                    borderRadius: 1.5,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                    backgroundColor: alpha(config.accent, 0.12),
                                    position: {xs: 'absolute', sm: 'static'},
                                    top: {xs: '50%', sm: 'auto'},
                                    right: {xs: 12, sm: 'auto'},
                                    transform: {xs: 'translateY(-50%)', sm: 'none'},
                                }}
                            >
                                <config.icon aria-hidden sx={{fontSize: {xs: 18, sm: 24}, color: config.accent}} />
                            </Box>
                        </Stack>
                    </StatCardTile>
                </Grid>
            ))}
        </Grid>
    );
}

export default PermissionsStatCards;
