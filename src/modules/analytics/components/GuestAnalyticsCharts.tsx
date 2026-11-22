import React, {useEffect, useMemo, useState} from 'react';
import {Box, Pagination, useMediaQuery} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import {BarChart} from '@mui/x-charts/BarChart';

import {ChartCard, ChartEmpty, chartSx} from '@modules/analytics/components/AnalyticsCharts';
import type {
    AnalyticsGuestFrequencyDatum,
    AnalyticsTopGuestDatum,
    AnalyticsViewModel,
} from '@modules/analytics/types';

const SECTION_TEST_ID = 'analytics-guests-section';

const TOP_GUESTS_TEST_ID = 'analytics-top-guests-chart';
const TOP_GUESTS_TITLE = 'Top Guests';
const TOP_GUESTS_ARIA_LABEL = 'Bar chart showing the top guests by reservation count for the selected filters.';

const GUEST_FREQUENCY_TEST_ID = 'analytics-guest-repeat-chart';
const GUEST_FREQUENCY_TITLE = 'Repeat vs One-time Guests';
const GUEST_FREQUENCY_ARIA_LABEL = 'Bar chart comparing distinct guest counts for repeat and one-time guests for the selected filters.';

const RESERVATIONS_LABEL = 'Reservations';
const GUESTS_LABEL = 'Guests';
const MIN_CHART_HEIGHT = 220;
const ROW_HEIGHT = 44;
const BAND_WIDTH_MOBILE = 64;
const BAND_WIDTH_TABLET_OR_WIDER = 96;
const TICK_FONT_SIZE = 11;
const AXIS_LABEL_FONT_SIZE = 12;

/**
 * Shared horizontal-bar body for the two guest charts. The empty state is
 * handled here so every chart degrades identically when its own series is empty.
 */
function GuestBarChart({data, ariaLabel, countLabel}: {
    data: ReadonlyArray<AnalyticsTopGuestDatum | AnalyticsGuestFrequencyDatum>;
    ariaLabel: string;
    countLabel: string;
}): React.JSX.Element {
    const theme = useTheme();
    const isTabletOrWider = useMediaQuery(theme.breakpoints.up('sm'));
    const [page, setPage] = useState(0);
    const PAGE_SIZE = 7;

    useEffect(() => {
        setPage(0);
    }, [data]);

    const pageCount = Math.max(1, Math.ceil(data.length / PAGE_SIZE));

    const pagedData = useMemo(() => {
        const start = page * PAGE_SIZE;

        return data.slice(start, start + PAGE_SIZE);
    }, [data, page]);

    if (data.length === 0) {
        return <ChartEmpty />;
    }

    const tickLabelStyle = {fill: theme.palette.text.secondary, fontSize: TICK_FONT_SIZE};

    return (
        <Box sx={{width: '100%', minWidth: 0}}>
            <BarChart
                layout='horizontal'
                height={Math.max(MIN_CHART_HEIGHT, pagedData.length * ROW_HEIGHT)}
                margin={{left: isTabletOrWider ? 6 : 4, right: 4, top: 4, bottom: 4}}
                sx={chartSx(theme)}
                role='img'
                aria-label={ariaLabel}
                yAxis={[{
                    data: pagedData.map((datum) => datum.label),
                    scaleType: 'band',
                    width: isTabletOrWider ? BAND_WIDTH_TABLET_OR_WIDER : BAND_WIDTH_MOBILE,
                    tickLabelStyle,
                }]}
                xAxis={[{
                    tickLabelStyle,
                    label: countLabel,
                    labelStyle: {fill: theme.palette.text.secondary, fontSize: AXIS_LABEL_FONT_SIZE},
                }]}
                series={[{
                    data: pagedData.map((datum) => datum.count),
                    label: countLabel,
                    color: theme.palette.beige.main,
                }]}
                grid={{vertical: true}}
            />
            {pageCount > 1 && (
                <Box sx={{display: 'flex', justifyContent: 'center', mt: 1, pb: 0.5}}>
                    <Pagination count={pageCount} page={page + 1} onChange={(_, v) => setPage(v - 1)} size='small' color='primary' />
                </Box>
            )}
        </Box>
    );
}

/** Read-only guest charts appended after the team table on the analytics page. */
export function GuestAnalyticsCharts({model}: {model: AnalyticsViewModel}): React.JSX.Element {
    return (
        <Box
            data-testid={SECTION_TEST_ID}
            component='section'
            aria-label='Guests'
            sx={{display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0}}
        >
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: {xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))'},
                    gap: {xs: 1.5, md: 2},
                    minWidth: 0,
                }}
            >
                <Box sx={{minWidth: 0}}>
                    <ChartCard testId={TOP_GUESTS_TEST_ID} title={TOP_GUESTS_TITLE}>
                        <GuestBarChart data={model.topGuests} ariaLabel={TOP_GUESTS_ARIA_LABEL} countLabel={RESERVATIONS_LABEL} />
                    </ChartCard>
                </Box>
                <Box sx={{minWidth: 0}}>
                    <ChartCard testId={GUEST_FREQUENCY_TEST_ID} title={GUEST_FREQUENCY_TITLE} centerContent>
                        <GuestBarChart data={model.guestFrequency} ariaLabel={GUEST_FREQUENCY_ARIA_LABEL} countLabel={GUESTS_LABEL} />
                    </ChartCard>
                </Box>
            </Box>
        </Box>
    );
}
