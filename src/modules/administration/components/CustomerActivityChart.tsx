import {useId} from 'react';
import {Box, useMediaQuery, useTheme} from '@mui/material';
import {LineChart} from '@mui/x-charts/LineChart';
import {chartsTooltipClasses, lineClasses} from '@mui/x-charts';
import dayjs from 'dayjs';

import type {ActivityPoint} from '@modules/administration/utils/overviewMetrics';

/** The two lines of "Customer activity". A file of its own, because the charts are a large library. */
function CustomerActivityChart({points}: {points: readonly ActivityPoint[]}) {
    const theme = useTheme();
    const {palette} = theme;
    const isWide = useMediaQuery(theme.breakpoints.up('lg'));
    const gradientId = useId();
    const last = points.length - 1;
    // Counted back from the last day in equal steps, so no single date is left out between two others.
    const step = Math.max(1, Math.ceil(last / (isWide ? 6 : 3)));
    const highest = Math.max(0, ...points.map(({organizations, trials}) => Math.max(organizations, trials)));
    const tickStyle = {fill: palette.text.secondary, fontSize: 11};
    const days = points.map(({day}) => day);
    const line = {curve: 'monotoneX', shape: 'circle', showMark: ({index}: {index: number}) => index === last} as const;

    return (
        <Box aria-hidden sx={{
            // As high as the card beside it. Out of the flow, so that the chart can't hold the card open when that one gets lower.
            position: 'absolute', inset: 0,
            '& .MuiChartsGrid-line': {stroke: palette.borderPrimary, strokeDasharray: '4 5'},
            [`& .${lineClasses.line}`]: {strokeWidth: 2.5},
            [`& .${lineClasses.area}`]: {fill: `url(#${gradientId})`},
        }}>
            <LineChart
                hideLegend
                // The colour of the line stays below it, and the last dot is not cut off.
                margin={{top: 10, right: 18, bottom: 0, left: 0}}
                grid={{horizontal: true}}
                xAxis={[{
                    data: days, scaleType: 'point', height: 26, disableLine: true, disableTicks: true, tickLabelStyle: tickStyle,
                    tickLabelInterval: (_day, index) => (last - index) % step === 0,
                    valueFormatter: (day: string, {location}) => dayjs(day).format(location === 'tick' ? 'MMM D' : 'MMM D, YYYY'),
                }]}
                yAxis={[{min: 0, disableLine: true, disableTicks: true, ...(highest === 0 ? {max: 5} : {}), tickMinStep: Math.max(1, Math.ceil(highest / 5)), width: 34, tickLabelStyle: tickStyle}]}
                series={[
                    {...line, data: points.map(({organizations}) => organizations), label: 'New organizations', color: palette.primary.main, area: true},
                    {...line, data: points.map(({trials}) => trials), label: 'Trials started', color: palette.secondary.main},
                ]}
                slotProps={{tooltip: {sx: {
                    [`& .${chartsTooltipClasses.paper}`]: {bgcolor: 'backgroundSurfaceLight', color: 'text.primary', border: 1, borderColor: 'borderPrimary', borderRadius: '10px'},
                    [`& .${chartsTooltipClasses.cell}, & .${chartsTooltipClasses.valueCell}`]: {color: 'text.primary'},
                }}}}
            >
                <defs>
                    <linearGradient id={gradientId} x1='0' y1='0' x2='0' y2='1'>
                        <stop offset='0' stopColor={palette.primary.main} stopOpacity={0.28} />
                        <stop offset='1' stopColor={palette.primary.main} stopOpacity={0.02} />
                    </linearGradient>
                </defs>
            </LineChart>
        </Box>
    );
}

export default CustomerActivityChart;
