import React from 'react';
import type {ComponentType} from 'react';
import {Grid, useTheme} from '@mui/material';
import type {SvgIconProps} from '@mui/material';
import Apps from '@mui/icons-material/Apps';
import Groups from '@mui/icons-material/Groups';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import VerifiedUser from '@mui/icons-material/VerifiedUser';
import {alpha} from '@mui/material/styles';

import MetricCard from '@modules/app/components/MetricCard';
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
                    <MetricCard
                        label={config.label}
                        value={isLoading ? '—' : stats[config.key]}
                        description={config.description}
                        icon={config.icon}
                        accent={config.accent}
                        tintBg={alpha(config.accent, 0.12)}
                        valueTestId={`stat-${config.key}`}
                    />
                </Grid>
            ))}
        </Grid>
    );
}

export default PermissionsStatCards;
