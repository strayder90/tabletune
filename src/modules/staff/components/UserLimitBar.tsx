import {Box, LinearProgress, Typography} from '@mui/material';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';

import type {UserLimit} from '@modules/staff/utils/userLimit';

interface UserLimitBarProps extends UserLimit {
    used: number;
}

function describeRoom(left: number, planName: string): string {
    if (left > 0) return `You can add ${left} more`;

    return left === 0 ? `All users of the ${planName} plan are in use` : `${-left} more than the ${planName} plan includes`;
}

/** How many users the team has, and how many more the plan includes. */
function UserLimitBar({used, limit, planName}: UserLimitBarProps) {
    const left = limit - used;
    const isFull = left <= 0;

    return (
        <Box data-testid='user-limit' sx={{
            display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5, px: {xs: 1.5, sm: 2}, py: 1.25, borderRadius: '14px',
            border: 1, borderColor: 'borderPrimary', bgcolor: 'backgroundSurface',
        }}>
            <GroupsOutlined aria-hidden sx={{fontSize: 24, color: isFull ? 'warning.main' : 'primary.main'}} />
            <Box sx={{flex: 1, minWidth: 0}}>
                <Box sx={{display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 2, mb: 0.75}}>
                    <Typography variant='body2' sx={{color: 'text.secondary'}}>
                        <Box component='strong' sx={{color: 'text.primary'}}>{used}</Box> of {limit} users
                    </Typography>
                    <Typography variant='body2' sx={{fontWeight: 600, color: isFull ? 'warning.main' : 'text.primary'}}>{describeRoom(left, planName)}</Typography>
                </Box>
                <LinearProgress
                    // Nothing is loading here, and a screen reader should not say so.
                    role='meter'
                    variant='determinate'
                    aria-label='Users of the plan in use'
                    color={isFull ? 'warning' : 'primary'}
                    value={Math.min(100, used / limit * 100)}
                    sx={{height: 6, borderRadius: 3, ...(!isFull && {'& .MuiLinearProgress-bar': {background: ({palette}) => palette.gradientPrimary}})}}
                />
            </Box>
        </Box>
    );
}

export default UserLimitBar;
