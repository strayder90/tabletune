import {Box, ButtonBase, Skeleton, Stack, Typography} from '@mui/material';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import {Link} from 'react-router-dom';

import AttentionRow from '@modules/administration/components/AttentionRow';
import {OverviewCard, OverviewFailure, screenReaderOnlySx} from '@modules/administration/components/OverviewCard';
import type {AttentionItem} from '@modules/administration/utils/attention';
import EmptyListMessage from '@modules/app/components/EmptyListMessage';
import type {Operation} from '@utils/errors/operations';

interface NeedsAttentionCardProps {
    items: readonly AttentionItem[];
    /** Something is still on its way, so nobody can say that nothing waits. */
    isLoading: boolean;
    failures: readonly {operation: Operation; error: unknown; onRetry: () => void}[];
}

/** What waits for the admin, each line leading to exactly that. */
function NeedsAttentionCard({items, isLoading, failures}: NeedsAttentionCardProps) {
    return (
        <OverviewCard title='Needs attention' mark={<Box aria-hidden sx={{width: 8, height: 8, borderRadius: '50%', bgcolor: 'warning.main'}} />}>
            <Stack component='ul' sx={{listStyle: 'none', m: 0, p: 0, '& > li + li': {borderTop: 1, borderColor: 'glassBorder'}}}>
                {items.map((item) => (
                    <li key={item.key}>
                        <ButtonBase
                            component={Link}
                            to={item.path}
                            aria-label={`${item.label}: ${item.count}`}
                            sx={{
                                width: '100%', minHeight: 52, px: 0.75, py: 0.75, borderRadius: '10px', textAlign: 'left', color: 'text.primary',
                                '&:hover': {bgcolor: 'action.hover'}, '&.Mui-focusVisible': {outline: '2px solid', outlineColor: 'primary.light'},
                            }}
                        >
                            <AttentionRow item={item} />
                        </ButtonBase>
                    </li>
                ))}
                {isLoading && ['55%', '70%', '60%'].map((width) => (
                    <Stack component='li' key={width} direction='row' spacing={1.5} sx={{alignItems: 'center', minHeight: 52, px: 0.75}}>
                        <Skeleton variant='rounded' width={34} height={34} sx={{borderRadius: '10px'}} />
                        <Skeleton width={width} />
                    </Stack>
                ))}
            </Stack>
            {failures.length > 0 && (
                <Stack spacing={1} sx={{mt: items.length > 0 ? 1.5 : 0}}>
                    {failures.map((failure) => <OverviewFailure key={failure.operation} {...failure} />)}
                </Stack>
            )}
            {items.length === 0 && !isLoading && failures.length === 0 && (
                <Box sx={{flex: 1, display: 'grid', placeItems: 'center', py: 3}}>
                    <EmptyListMessage
                        icon={<CheckCircleOutlined sx={{fontSize: 44, color: 'success.main'}} />}
                        title='You’re all caught up'
                        description='No requests or upcoming actions need your attention.'
                    />
                </Box>
            )}
            {isLoading && <Typography role='status' sx={screenReaderOnlySx}>Loading what needs attention</Typography>}
        </OverviewCard>
    );
}

export default NeedsAttentionCard;
