import type {ReactNode} from 'react';
import {Stack, Typography} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';

import {getTodaysDayName} from '@/utils/date-utils';

interface OverviewHeadingProps {
    /** The event the overview is about, between the title and the day. */
    children?: ReactNode;
    showsToday?: boolean;
}

/** The heading of the dashboard. `PageLoader` shows it too, so that it is there before the data. */
function OverviewHeading({children, showsToday = true}: OverviewHeadingProps): React.JSX.Element {
    return (
        <Stack spacing={0.2} sx={{minWidth: 0}}>
            <Typography variant='h5' sx={{color: 'text.primary', fontWeight: 700}}>
                Overview
            </Typography>

            {children}

            {showsToday && (
                <Stack direction='row' spacing={1} sx={{alignItems: 'center', minWidth: 0}}>
                    <CalendarMonthOutlined sx={{fontSize: 15, color: 'text.disabled', flexShrink: 0}} />
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        {`${getTodaysDayName(new Date())} — Today's operations`}
                    </Typography>
                </Stack>
            )}
        </Stack>
    );
}

export default OverviewHeading;
