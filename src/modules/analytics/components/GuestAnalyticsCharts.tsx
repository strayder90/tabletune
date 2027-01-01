import React from 'react';
import {Box} from '@mui/material';

import {HorizontalCountChart} from '@modules/analytics/components/AnalyticsCharts';
import ChartCard from '@modules/analytics/components/ChartCard';
import type {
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
                        <HorizontalCountChart data={model.topGuests} ariaLabel={TOP_GUESTS_ARIA_LABEL} countLabel={RESERVATIONS_LABEL} />
                    </ChartCard>
                </Box>
                <Box sx={{minWidth: 0}}>
                    <ChartCard testId={GUEST_FREQUENCY_TEST_ID} title={GUEST_FREQUENCY_TITLE} centerContent>
                        <HorizontalCountChart data={model.guestFrequency} ariaLabel={GUEST_FREQUENCY_ARIA_LABEL} countLabel={GUESTS_LABEL} />
                    </ChartCard>
                </Box>
            </Box>
        </Box>
    );
}
