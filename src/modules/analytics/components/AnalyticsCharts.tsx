import React, {useEffect, useMemo, useState} from 'react';
import {Box, Pagination, Paper, Typography, useMediaQuery} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import type {Theme} from '@mui/material/styles';
import {BarChart} from '@mui/x-charts/BarChart';
import {LineChart} from '@mui/x-charts/LineChart';
import {chartsTooltipClasses} from '@mui/x-charts';

import type {
    AnalyticsChartCardProps,
    AnalyticsEventDatum,
    AnalyticsStaffDatum,
    AnalyticsTrendPoint,
    AnalyticsViewModel,
} from '@modules/analytics/types';

export const EMPTY_MESSAGE = 'No chart data for the selected filters.';

export function chartSx(theme: Theme) {
    return {
        width: '100%',
        minWidth: 0,
        [`& .${chartsTooltipClasses.paper}`]: {
            backgroundColor: 'backgroundSurfaceLight',
            color: 'text.primary',
            border: '1px solid',
            borderColor: 'borderPrimary',
        },
        [`& .${chartsTooltipClasses.cell}`]: {
            color: 'text.primary',
        },
        [`& .${chartsTooltipClasses.valueCell}`]: {
            color: theme.palette.text.primary,
        },
    };
}

export function ChartCard({testId, title, children, centerContent = false}: AnalyticsChartCardProps): React.JSX.Element {
    return (
        <Paper
            elevation={0}
            data-testid={testId}
            sx={{
                p: 2,
                minWidth: 0,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                backgroundColor: 'backgroundSurface',
                height: '100%',
                ...(centerContent ? {display: 'flex', flexDirection: 'column'} : {}),
            }}
        >
            <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 700, mb: 1}}>
                {title}
            </Typography>
            <Box
                sx={{
                    width: '100%',
                    minWidth: 0,
                    ...(centerContent
                        ? {flexGrow: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center'}
                        : {}),
                }}
            >
                {children}
            </Box>
        </Paper>
    );
}

export function ChartEmpty(): React.JSX.Element {
    return (
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 160,
                px: 2,
                textAlign: 'center',
            }}
        >
            <Typography variant='body2' sx={{color: 'text.secondary'}}>
                {EMPTY_MESSAGE}
            </Typography>
        </Box>
    );
}

export function ReservationsTrendChart({data}: {data: AnalyticsTrendPoint[]}): React.JSX.Element {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
    const isWide = useMediaQuery(theme.breakpoints.up('lg'));

    if (data.length === 0) {
        return <ChartEmpty />;
    }

    const labelCount = Math.min(data.length, isMobile ? 3 : isWide ? 12 : 6);
    const labelIndices = new Set(
        data.length === 1
            ? [0]
            : Array.from({length: labelCount}, (_unused, index) =>
                Math.round(index * (data.length - 1) / (labelCount - 1)))
    );
    const tickStyle = {fill: theme.palette.text.secondary, fontSize: 11};

    return (
        <LineChart
            height={320}
            margin={{right: 48}}
            sx={chartSx(theme)}
            xAxis={[{
                data: data.map((point) => point.date),
                scaleType: 'point',
                tickLabelInterval: (_value, index) => labelIndices.has(index),
                tickLabelStyle: tickStyle,
                label: 'Date',
                labelStyle: {fill: theme.palette.text.secondary, fontSize: 12},
            }]}
            yAxis={[{
                tickLabelStyle: tickStyle,
                label: 'Reservations',
                labelStyle: {fill: theme.palette.text.secondary, fontSize: 12},
            }]}
            series={[{
                data: data.map((point) => point.count),
                label: 'Reservations',
                color: theme.palette.primary.main,
                showMark: false,
            }]}
            grid={{horizontal: true}}
        />
    );
}

export function HorizontalCountChart({data, countLabel, ariaLabel, integerTicks = false}: {
    data: ReadonlyArray<{label: string; count: number}>;
    countLabel: string;
    ariaLabel?: string;
    integerTicks?: boolean;
}): React.JSX.Element {
    const theme = useTheme();
    const isTabletOrWider = useMediaQuery(theme.breakpoints.up('sm'));
    const [page, setPage] = useState(0);
    const pageSize = 7;

    useEffect(() => {
        setPage(0);
    }, [data]);

    const pageCount = Math.max(1, Math.ceil(data.length / pageSize));
    const pagedData = useMemo(() => data.slice(page * pageSize, (page + 1) * pageSize), [data, page]);

    if (data.length === 0) return <ChartEmpty />;

    const tickStyle = {fill: theme.palette.text.secondary, fontSize: 11};
    const maxCount = pagedData.reduce((max, point) => Math.max(max, point.count), 0);

    return (
        <Box sx={{width: '100%', minWidth: 0}}>
            <BarChart
                layout='horizontal'
                height={Math.max(220, pagedData.length * 44)}
                margin={{left: isTabletOrWider ? 6 : 4, right: 4, top: 4, bottom: 4}}
                sx={chartSx(theme)}
                role={ariaLabel ? 'img' : undefined}
                aria-label={ariaLabel}
                yAxis={[{
                    data: pagedData.map((point) => point.label),
                    scaleType: 'band',
                    width: isTabletOrWider ? 96 : 64,
                    tickLabelStyle: tickStyle,
                }]}
                xAxis={[{
                    ...(integerTicks ? {tickMinStep: Math.max(1, Math.ceil(maxCount / 5))} : {}),
                    tickLabelStyle: tickStyle,
                    label: countLabel,
                    labelStyle: {fill: theme.palette.text.secondary, fontSize: 12},
                }]}
                series={[{
                    data: pagedData.map((point) => point.count),
                    label: countLabel,
                    color: theme.palette.beige.main,
                }]}
                grid={{vertical: true}}
            />
            {pageCount > 1 && (
                <Box sx={{display: 'flex', justifyContent: 'center', mt: 1, pb: 0.5}}>
                    <Pagination count={pageCount} page={page + 1} onChange={(_, value) => setPage(value - 1)} size='small' color='primary' />
                </Box>
            )}
        </Box>
    );
}

export function ReservationsByStaffChart({data}: {data: AnalyticsStaffDatum[]}) {
    return <HorizontalCountChart data={data} countLabel='Reservations' integerTicks />;
}

export function ReservationsByEventChart({data}: {data: AnalyticsEventDatum[]}): React.JSX.Element {
    const theme = useTheme();

    if (data.length === 0) {
        return <ChartEmpty />;
    }

    const tickStyle = {fill: theme.palette.text.secondary, fontSize: 11};

    return (
        <BarChart
            height={320}
            sx={chartSx(theme)}
            xAxis={[{
                data: data.map((point) => point.label),
                scaleType: 'band',
                tickLabelStyle: tickStyle,
            }]}
            yAxis={[{
                tickLabelStyle: tickStyle,
                label: 'Reservations',
                labelStyle: {fill: theme.palette.text.secondary, fontSize: 12},
            }]}
            series={[{
                data: data.map((point) => point.count),
                label: 'Reservations',
                color: theme.palette.success.main,
            }]}
            grid={{horizontal: true}}
        />
    );
}

function AnalyticsCharts({model}: {model: AnalyticsViewModel}): React.JSX.Element {
    return (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: {xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))'},
                gap: {xs: 1.5, md: 2},
                minWidth: 0,
            }}
        >
            <Box sx={{gridColumn: {xs: 'auto', lg: '1 / -1'}, minWidth: 0}}>
                <ChartCard testId='analytics-trend-chart' title='Reservations Trend'>
                    <ReservationsTrendChart data={model.trend} />
                </ChartCard>
            </Box>
            <Box sx={{minWidth: 0}}>
                <ChartCard testId='analytics-staff-chart' title='Users' centerContent>
                    <ReservationsByStaffChart data={model.byStaff} />
                </ChartCard>
            </Box>
            <Box sx={{minWidth: 0}}>
                <ChartCard testId='analytics-event-chart' title='Events'>
                    <ReservationsByEventChart data={model.byEvent} />
                </ChartCard>
            </Box>
        </Box>
    );
}

export default AnalyticsCharts;
