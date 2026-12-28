import {Box} from '@mui/material';

interface CountBadgeProps {
    count: number;
}

/** How many entries of a tab wait for the admin. Nothing when there are none. */
function CountBadge({count}: CountBadgeProps) {
    if (count === 0) return null;

    return (
        <Box
            component='span'
            aria-label={`${count} open`}
            sx={{
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, minWidth: 22, height: 22, px: 0.75,
                borderRadius: '11px', bgcolor: 'error.main', color: 'common.white', fontSize: '0.75rem', fontWeight: 700,
            }}
        >
            {count > 99 ? '99+' : count}
        </Box>
    );
}

export default CountBadge;
