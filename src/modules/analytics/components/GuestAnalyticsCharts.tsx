import React from 'react';
import {Box, Typography, useMediaQuery} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import {BarChart} from '@mui/x-charts/BarChart';

import {ChartCard, ChartEmpty, chartSx} from '@modules/analytics/components/AnalyticsCharts';
import type {
    AnalyticsGuestFrequencyDatum,
    AnalyticsGuestTagDatum,
    AnalyticsTopGuestDatum,
    AnalyticsViewModel,
} from '@modules/analytics/types';

const SECTION_TEST_ID = 'analytics-guests-section';
const SECTION_HEADING_ID = 'analytics-guests-heading';
const SECTION_DISCLOSURE_ID = 'analytics-guests-disclosure';
const SECTION_TITLE = 'Guests';
const DISCLOSURE_COPY = 'Guests can carry multiple tags, so tag shares may total more than 100%.';

const TOP_GUESTS_TEST_ID = 'analytics-top-guests-chart';
const TOP_GUESTS_TITLE = 'Top Guests';
const TOP_GUESTS_ARIA_LABEL = 'Bar chart showing the top guests by reservation count for the selected filters.';

const GUEST_TAG_TEST_ID = 'analytics-guest-tag-mix-chart';
const GUEST_TAG_TITLE = 'Guest Tag Mix';
const GUEST_TAG_ARIA_LABEL = 'Bar chart showing reservation counts by guest tag. Guests can carry multiple tags, so tag shares may total more than 100%.';

const GUEST_FREQUENCY_TEST_ID = 'analytics-guest-repeat-chart';
const GUEST_FREQUENCY_TITLE = 'Repeat vs One-time Guests';
const GUEST_FREQUENCY_ARIA_LABEL = 'Bar chart comparing distinct guest counts for repeat and one-time guests for the selected filters.';

const RESERVATIONS_LABEL = 'Reservations';
const GUESTS_LABEL = 'Guests';
const MIN_CHART_HEIGHT = 220;
const ROW_HEIGHT = 44;
const BAND_WIDTH_MOBILE = 100;
const BAND_WIDTH_TABLET_OR_WIDER = 150;
const TICK_FONT_SIZE = 11;
const AXIS_LABEL_FONT_SIZE = 12;

/**
 * Shared horizontal-bar body for the three guest charts. The empty state is
 * handled here so every chart degrades identically when its own series is empty.
 */
function GuestBarChart({data, ariaLabel, countLabel}: {
    data: ReadonlyArray<AnalyticsTopGuestDatum | AnalyticsGuestTagDatum | AnalyticsGuestFrequencyDatum>;
    ariaLabel: string;
    countLabel: string;
}): React.JSX.Element {
    const theme = useTheme();
    const isTabletOrWider = useMediaQuery(theme.breakpoints.up('sm'));

    if (data.length === 0) {
        return <ChartEmpty />;
    }

    const tickLabelStyle = {fill: theme.palette.text.secondary, fontSize: TICK_FONT_SIZE};

    return (
        <BarChart
            layout='horizontal'
            height={Math.max(MIN_CHART_HEIGHT, data.length * ROW_HEIGHT)}
            sx={chartSx(theme)}
            role='img'
            aria-label={ariaLabel}
            yAxis={[{
                data: data.map((datum) => datum.label),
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
                data: data.map((datum) => datum.count),
                label: countLabel,
                color: theme.palette.beige.main,
            }]}
            grid={{vertical: true}}
        />
    );
}

/** Read-only guest charts appended after the team table on the analytics page. */
export function GuestAnalyticsCharts({model}: {model: AnalyticsViewModel}): React.JSX.Element {
    return (
        <Box
            data-testid={SECTION_TEST_ID}
            component='section'
            aria-labelledby={SECTION_HEADING_ID}
            aria-describedby={SECTION_DISCLOSURE_ID}
            sx={{display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0}}
        >
            <Typography
                variant='subtitle1'
                component='h2'
                id={SECTION_HEADING_ID}
                sx={{color: 'text.primary', fontWeight: 700}}
            >
                {SECTION_TITLE}
            </Typography>
            <Typography variant='caption' id={SECTION_DISCLOSURE_ID} sx={{color: 'text.secondary'}}>
                {DISCLOSURE_COPY}
            </Typography>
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
                    <ChartCard testId={GUEST_TAG_TEST_ID} title={GUEST_TAG_TITLE}>
                        <GuestBarChart data={model.guestTagMix} ariaLabel={GUEST_TAG_ARIA_LABEL} countLabel={RESERVATIONS_LABEL} />
                    </ChartCard>
                </Box>
                <Box sx={{minWidth: 0}}>
                    <ChartCard testId={GUEST_FREQUENCY_TEST_ID} title={GUEST_FREQUENCY_TITLE}>
                        <GuestBarChart data={model.guestFrequency} ariaLabel={GUEST_FREQUENCY_ARIA_LABEL} countLabel={GUESTS_LABEL} />
                    </ChartCard>
                </Box>
            </Box>
        </Box>
    );
}
