import type {ReactNode} from 'react';
import {Box, Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface DetailSectionProps {
    title: string;
    Icon?: SvgIconComponent;
    /** Draws a line between the rows. */
    divided?: boolean;
    children: ReactNode;
}

/** Titled panel of a `DetailsDialog`, usually filled with `DetailRow`s. */
function DetailSection({title, Icon, divided = false, children}: DetailSectionProps) {
    return (
        <Box sx={{
            px: 1.75, py: 1, borderRadius: '14px', border: 1, borderColor: 'borderPrimary', bgcolor: 'glassBackground',
            ...(divided && {'& > :not(:last-child) > .detail-row': {borderBottom: 1, borderColor: 'glassBorder'}}),
        }}>
            <Stack direction='row' spacing={1.5} sx={{alignItems: 'center', mb: 0.5, color: 'primary.main'}}>
                {Icon && <Icon sx={{fontSize: 20}} />}
                <Typography component='h3' sx={{fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase'}}>{title}</Typography>
            </Stack>
            {children}
        </Box>
    );
}

export default DetailSection;
