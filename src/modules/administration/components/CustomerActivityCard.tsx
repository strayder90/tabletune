import {useMemo} from 'react';
import {Box, Skeleton, Stack, Typography} from '@mui/material';

import CustomerActivityChart from '@modules/administration/components/lazyCustomerActivityChart';
import {OverviewCard, OverviewFailure, screenReaderOnlySx} from '@modules/administration/components/OverviewCard';
import {buildActivity} from '@modules/administration/utils/overviewMetrics';
import type {OverviewPeriod} from '@modules/administration/utils/overviewPeriod';
import InfoTooltip from '@modules/app/components/InfoTooltip';
import type {Organization} from '@/types/firestore';

/** The same while it loads, so that nothing moves when the chart arrives. */
const CHART_HEIGHT = {xs: 220, sm: 272};

interface CustomerActivityCardProps {
    organizations: readonly Organization[] | undefined;
    period: OverviewPeriod;
    /** Nothing was loaded before it failed. */
    error: unknown;
    onRetry: () => void;
}

/** How many customers came. Not how many there were on each day, because nobody wrote that down. */
function CustomerActivityCard({organizations, period, error, onRetry}: CustomerActivityCardProps) {
    const points = useMemo(() => buildActivity(organizations ?? [], period), [organizations, period]);
    const {organizations: created, trials: started} = points[points.length - 1];
    const legend = [{label: 'New organizations', count: created, color: 'primary.main'}, {label: 'Trials started', count: started, color: 'secondary.main'}];

    return (
        <OverviewCard
            title='Customer activity'
            info={(
                <InfoTooltip label='About customer activity'>
                    Added up day by day over the chosen period. Customers who were deleted since are missing. How many were paying on an earlier day
                    is not recorded, so it can’t be shown.
                </InfoTooltip>
            )}
            action={(
                <Stack direction='row' useFlexGap sx={{flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.25}}>
                    {legend.map(({label, count, color}) => (
                        <Stack key={label} direction='row' spacing={0.75} sx={{alignItems: 'center'}}>
                            <Box aria-hidden sx={{width: 9, height: 9, borderRadius: '50%', bgcolor: color}} />
                            <Typography component='span' sx={{fontSize: '0.8125rem', color: 'text.secondary', whiteSpace: 'nowrap'}}>
                                {label}
                                {organizations && <Box component='strong' sx={{ml: 0.75, color: 'text.primary', fontVariantNumeric: 'tabular-nums'}}>{count}</Box>}
                            </Typography>
                        </Stack>
                    ))}
                </Stack>
            )}
        >
            {organizations ? (
                <>
                    <Typography sx={screenReaderOnlySx}>
                        {`${period.label}: ${legend.map(({label, count}) => `${label}: ${count}`).join(', ')}.`}
                    </Typography>
                    <Box sx={{position: 'relative', flex: 1, minHeight: CHART_HEIGHT}}><CustomerActivityChart points={points} /></Box>
                </>
            ) : error ? <OverviewFailure error={error} operation='load-administration' onRetry={onRetry} />
                : <Skeleton variant='rounded' sx={{flex: 1, minHeight: CHART_HEIGHT, borderRadius: '12px'}} />}
        </OverviewCard>
    );
}

export default CustomerActivityCard;
