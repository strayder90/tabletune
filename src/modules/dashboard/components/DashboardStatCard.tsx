import React from 'react';
import type {ComponentType} from 'react';
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import {Box} from '@mui/material';
import type {SvgIconProps} from '@mui/material';
import {alpha} from '@mui/material/styles';

import MetricCard from '@modules/app/components/MetricCard';
import type {DashboardMetricTone, DashboardStatCardProps} from '@modules/dashboard/types';
import {themePalette as dashboardPalette} from '@utils/mui';

interface MetricToneConfig {
    icon: ComponentType<SvgIconProps>;
    accent: string;
    tintBg: string;
}

const metricToneConfig: Record<DashboardMetricTone, MetricToneConfig> = {
    primary: {
        icon: EventNoteOutlined,
        accent: dashboardPalette.primary,
        tintBg: alpha(dashboardPalette.primary, 0.12),
    },
    gold: {
        icon: PeopleOutlined,
        accent: dashboardPalette.beige,
        tintBg: alpha(dashboardPalette.beige, 0.12),
    },
    success: {
        icon: TableRestaurantOutlined,
        accent: dashboardPalette.success,
        tintBg: alpha(dashboardPalette.success, 0.12),
    },
    warning: {
        icon: WorkspacePremiumOutlined,
        accent: dashboardPalette.warning,
        tintBg: alpha(dashboardPalette.warning, 0.12),
    },
};

function DashboardStatCard({metric}: DashboardStatCardProps): React.JSX.Element {
    const config = metricToneConfig[metric.tone];

    return (
        <MetricCard
            label={metric.label}
            value={metric.valueColor ? <Box component='span' sx={{color: metric.valueColor, textTransform: 'none'}}>{metric.value}</Box> : metric.value}
            description={metric.description}
            icon={config.icon}
            accent={config.accent}
            tintBg={config.tintBg}
        />
    );
}

export default DashboardStatCard;
