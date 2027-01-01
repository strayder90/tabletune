import React, {useEffect, useMemo, useState} from 'react';
import {Box, Pagination, useMediaQuery} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import {BarChart} from '@mui/x-charts/BarChart';
import {LineChart} from '@mui/x-charts/LineChart';

import BookingTypesChart from '@modules/analytics/components/BookingTypesChart';
import ChartCard, {ChartEmpty} from '@modules/analytics/components/ChartCard';
import {axisLabelStyle, chartSx, countAxis, tickLabelStyle} from '@modules/analytics/styles/charts.styles';
import type {
    AnalyticsCountDatum,
    AnalyticsStaffDatum,
    AnalyticsTrendPoint,
    AnalyticsViewModel,
} from '@modules/analytics/types';

export function ReservationsTrendChart({data}: {data: AnalyticsTrendPoint[]}): React.JSX.Element {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

    if (data.length === 0) {
        return <ChartEmpty />;
    }

    // Counted back from the last day in equal steps, so no single date is left out between two others.
    const last = data.length - 1;
    const step = Math.max(1, Math.ceil(last / (isMobile ? 2 : 5)));
    const tickStyle = tickLabelStyle(theme);

    return (
        <LineChart
            height={320}
            hideLegend
            margin={{right: 48}}
            sx={chartSx(theme)}
            xAxis={[{
                data: data.map((point) => point.date),
                scaleType: 'point',
                tickLabelInterval: (_value, index) => (last - index) % step === 0,
                tickLabelStyle: tickStyle,
                label: 'Date',
                labelStyle: axisLabelStyle(theme),
            }]}
            yAxis={[countAxis(theme, 'Reservations', data.map((point) => point.count))]}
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

export function HorizontalCountChart({data, countLabel, ariaLabel}: {
    data: readonly AnalyticsCountDatum[];
    countLabel: string;
    ariaLabel?: string;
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

    const tickStyle = tickLabelStyle(theme);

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
                xAxis={[countAxis(theme, countLabel, pagedData.map((point) => point.count))]}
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
    return <HorizontalCountChart data={data} countLabel='Reservations' />;
}

/** Reservations as columns: for each event, each day of the week or each hour. */
function ColumnCountChart({data, color, labelEvery = 1}: {
    data: readonly AnalyticsCountDatum[];
    color: string;
    /** Writes only every so many labels, where there is no room for all. */
    labelEvery?: number;
}): React.JSX.Element {
    const theme = useTheme();
    const counts = data.map((point) => point.count);

    if (!counts.some(Boolean)) return <ChartEmpty />;

    return (
        <BarChart
            height={320}
            sx={chartSx(theme)}
            hideLegend
            borderRadius={4}
            xAxis={[{
                data: data.map((point) => point.label),
                scaleType: 'band',
                categoryGapRatio: 0.4,
                tickLabelInterval: (_value, index) => index % labelEvery === 0,
                tickLabelStyle: tickLabelStyle(theme),
            }]}
            yAxis={[countAxis(theme, 'Reservations', counts)]}
            series={[{data: counts, label: 'Reservations', color}]}
            grid={{horizontal: true}}
        />
    );
}

function AnalyticsCharts({model}: {model: AnalyticsViewModel}): React.JSX.Element {
    const {breakpoints, palette} = useTheme();
    const isMobile = useMediaQuery(breakpoints.down('sm'));

    return (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: {xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))'},
                gap: {xs: 1.5, md: 2},
                minWidth: 0,
            }}
        >
            <ChartCard testId='analytics-trend-chart' title='Reservations Trend' subtitle='Reservations made each day'>
                <ReservationsTrendChart data={model.trend} />
            </ChartCard>
            <ChartCard testId='analytics-hours-chart' title='Peak Reservation Hours' subtitle='The hours guests are booked for' centerContent>
                <ColumnCountChart data={model.byHour} color={palette.secondary.main} labelEvery={isMobile ? 6 : 3} />
            </ChartCard>
            <ChartCard testId='analytics-weekday-chart' title='Reservations by Day' subtitle='The days of the week guests are booked for' centerContent>
                <ColumnCountChart data={model.byWeekday} color={palette.info.main} />
            </ChartCard>
            <ChartCard testId='analytics-types-chart' title='Booking Types' subtitle='Planned reservations and walk-in guests' centerContent>
                <BookingTypesChart data={model.bookingTypes} />
            </ChartCard>
            <ChartCard testId='analytics-staff-chart' title='Users' centerContent>
                <ReservationsByStaffChart data={model.byStaff} />
            </ChartCard>
            <ChartCard testId='analytics-event-chart' title='Events' centerContent>
                <ColumnCountChart data={model.byEvent} color={palette.success.main} />
            </ChartCard>
        </Box>
    );
}

export default AnalyticsCharts;
