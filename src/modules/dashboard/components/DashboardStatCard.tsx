import React from 'react';
import type {ComponentType} from 'react';
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import TableRestaurantOutlined from '@mui/icons-material/TableRestaurantOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import {Box} from '@mui/material';
import type {SvgIconProps} from '@mui/material';
import {alpha, useTheme} from '@mui/material/styles';

import MetricCard from '@modules/app/components/MetricCard';
import type {DashboardMetricTone, DashboardStatCardProps} from '@modules/dashboard/types';

const icons: Record<DashboardMetricTone, ComponentType<SvgIconProps>> = {
    primary: EventNoteOutlined,
    gold: PeopleOutlined,
    success: TableRestaurantOutlined,
    warning: WorkspacePremiumOutlined,
};

function DashboardStatCard({metric}: DashboardStatCardProps): React.JSX.Element {
    const {palette} = useTheme();
    const accent = metric.tone === 'gold' ? palette.beige.main : palette[metric.tone].main;

    return (
        <MetricCard
            label={metric.label}
            value={metric.valueColor ? <Box component='span' sx={{color: metric.valueColor, textTransform: 'none'}}>{metric.value}</Box> : metric.value}
            description={metric.description}
            icon={icons[metric.tone]}
            accent={accent}
            tintBg={alpha(accent, 0.12)}
        />
    );
}

export default DashboardStatCard;
