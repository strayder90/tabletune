import React, {useState} from 'react';
import {Box, Divider, Pagination, Paper, Stack, Typography} from '@mui/material';

import ActivityRow from '@modules/dashboard/components/ActivityRow';
import type {RecentActivityCardProps} from '@modules/dashboard/types';

const PAGE_SIZE = 6;

function RecentActivityCard({activityItems}: RecentActivityCardProps): React.JSX.Element {
    const [page, setPage] = useState(1);
    const totalPages = Math.max(1, Math.ceil(activityItems.length / PAGE_SIZE));

    // Clamp during render (not in an effect) so a shrinking feed across a page
    // boundary renders rows immediately instead of flashing the empty state for
    // one frame on the stale page.
    const safePage = Math.min(page, totalPages);

    const pagedItems = activityItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

    return (
        <Paper
            elevation={0}
            sx={{
                p: 2,
                height: '100%',
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: 'borderPrimary',
                backgroundColor: 'backgroundSurface',
            }}
        >
            <Stack spacing={0.25} sx={{alignItems: 'center'}}>
                <Typography variant='subtitle1' sx={{color: 'text.primary', fontWeight: 600, letterSpacing: '0.5px'}}>
                    {'RECENT ACTIVITY'}
                </Typography>
                <Typography variant='body2' sx={{color: 'text.secondary'}}>
                    {'Latest updates from today'}
                </Typography>
            </Stack>

            <Divider sx={{borderColor: 'borderPrimary', mb: 2}} />

            {pagedItems.length > 0 ? (
                <>
                    <Stack role='list' spacing={3}>
                        {pagedItems.map((item) => (
                            <ActivityRow key={item.id} item={item}/>
                        ))}
                    </Stack>
                    {totalPages > 1 ? (
                        <Box sx={{display: 'flex', justifyContent: 'center', mt: 2}}>
                            <Pagination
                                size='small'
                                shape='rounded'
                                count={totalPages}
                                page={safePage}
                                onChange={(_event, newPage) => setPage(newPage)}
                                aria-label='Activity pagination'
                            />
                        </Box>
                    ) : null}
                </>
            ) : (
                <Typography variant='body2' sx={{color: 'text.disabled', textAlign: 'center', py: 3}}>
                    {'No recent activity'}
                </Typography>
            )}
        </Paper>
    );
}

export default RecentActivityCard;
