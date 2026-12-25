import React from 'react';
import {
    Box,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import {alpha, useTheme} from '@mui/material/styles';
import EventNoteOutlined from '@mui/icons-material/EventNoteOutlined';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import type {SvgIconProps} from '@mui/material';
import type {ComponentType} from 'react';

import type {AnalyticsSummary} from '@modules/analytics/types';

interface SummaryCardsProps {
    summary: AnalyticsSummary;
}

interface SummaryCardConfig {
    key: string;
    label: string;
    value: string;
    description: string;
    icon: ComponentType<SvgIconProps>;
    tone: 'primary' | 'beige' | 'success' | 'warning';
}

function SummaryCards({summary}: SummaryCardsProps): React.JSX.Element {
    const theme = useTheme();
    const average = summary.averagePerDay === null ? '—' : summary.averagePerDay.toFixed(1);

    const cards: SummaryCardConfig[] = [
        {
            key: 'total',
            label: 'Total Reservations',
            value: String(summary.totalReservations),
            description: 'Across the selected filters',
            icon: EventNoteOutlined,
            tone: 'primary',
        },
        {
            key: 'team',
            label: 'Active Team Members',
            value: String(summary.activeTeamMembers),
            description: 'Assigned to this venue',
            icon: PeopleOutlined,
            tone: 'success',
        },
        {
            key: 'average',
            label: 'Average per Day',
            value: average,
            description: 'Reservations per selected day',
            icon: TrendingUpOutlined,
            tone: 'beige',
        },
        {
            key: 'top-creator',
            label: 'Top Creator',
            value: summary.topCreator?.label ?? '—',
            description: summary.topCreator
                ? `${summary.topCreator.count} reservations`
                : 'No reservations in range',
            icon: WorkspacePremiumOutlined,
            tone: 'warning',
        },
    ];

    return (
        <Box
            data-testid='analytics-summary-cards'
            sx={{
                display: 'grid',
                gridTemplateColumns: {xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))'},
                gap: {xs: 1.5, md: 2},
                // The summary grid becomes four-up only above tablet/desktop width.
                '@media (min-width: 1025px)': {
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                },
            }}
        >
            {cards.map((card) => {
                const color = theme.palette[card.tone].main;
                const isTopCreator = card.key === 'top-creator';

                return (
                    <Paper
                        key={card.key}
                        elevation={0}
                        sx={{
                            p: 2,
                            minWidth: 0,
                            borderRadius: 2.5,
                            border: '1px solid',
                            borderColor: 'borderPrimary',
                            backgroundColor: 'backgroundSurface',
                            display: isTopCreator ? undefined : {xs: 'none', sm: 'block'},
                        }}
                    >
                        <Stack direction='row' spacing={1.5} sx={{alignItems: 'flex-start', minWidth: 0}}>
                            <Box
                                aria-hidden
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    width: 36,
                                    height: 36,
                                    flexShrink: 0,
                                    borderRadius: 1.5,
                                    backgroundColor: alpha(color, 0.12),
                                    color,
                                }}
                            >
                                <card.icon sx={{fontSize: 20}} />
                            </Box>
                            <Box sx={{minWidth: 0}}>
                                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                                    {card.label}
                                </Typography>
                                <Typography
                                    data-testid={`analytics-${card.key}-value`}
                                    variant={isTopCreator ? 'subtitle1' : 'h5'}
                                    title={card.value}
                                    sx={{
                                        color: 'text.primary',
                                        fontWeight: 700,
                                        fontSize: isTopCreator ? {xs: '1rem', sm: '1.05rem', md: '1.1rem'} : undefined,
                                        lineHeight: isTopCreator ? 1.3 : undefined,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {card.value}
                                </Typography>
                                <Typography variant='caption' sx={{color: 'text.disabled', display: 'block'}}>
                                    {card.description}
                                </Typography>
                                {card.key === 'top-creator' && summary.topCreator && (
                                    <Typography variant='caption' sx={{color: 'text.secondary', display: 'block'}}>
                                        {summary.topCreator.share.toFixed(1)}%
                                    </Typography>
                                )}
                            </Box>
                        </Stack>
                    </Paper>
                );
            })}
        </Box>
    );
}

export default SummaryCards;
