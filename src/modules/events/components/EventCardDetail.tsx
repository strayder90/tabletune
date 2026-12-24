import type {ReactNode} from 'react';
import {Box, Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface EventCardDetailProps {
    Icon: SvgIconComponent;
    /** Small caption above the value. */
    label?: string;
    value: string;
    /** Shown at the right end, such as an arrow. */
    end?: ReactNode;
}

/** Icon with a value, one half of the middle row of an event card. */
function EventCardDetail({Icon, label, value, end}: EventCardDetailProps) {
    return (
        <Stack direction='row' spacing={0.75} sx={{alignItems: 'center', width: '100%', minWidth: 0, minHeight: 44}}>
            <Icon sx={{fontSize: 20, color: 'text.secondary', flexShrink: 0}} />
            <Box sx={{flex: 1, minWidth: 0}}>
                {label && <Typography variant='caption' sx={{display: 'block', lineHeight: 1.3, color: 'textMuted'}}>{label}</Typography>}
                <Typography
                    variant='body2'
                    title={value}
                    sx={{
                        fontWeight: 600, lineHeight: 1.3, color: 'text.primary', overflowWrap: 'anywhere', overflow: 'hidden',
                        display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2,
                    }}
                >
                    {value}
                </Typography>
            </Box>
            {end}
        </Stack>
    );
}

export default EventCardDetail;
