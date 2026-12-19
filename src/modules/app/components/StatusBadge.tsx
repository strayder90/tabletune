import {Box, Typography} from '@mui/material';

interface StatusBadgeProps {
    label: string;
    dot: string;
    background: string;
    color: string;
}

function StatusBadge({label, dot, background, color}: StatusBadgeProps) {
    return (
        <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.5, borderRadius: 1.5, bgcolor: background}}>
            <Box
                sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: dot,
                    flexShrink: 0,
                    boxShadow: `0 0 4px ${dot}40`,
                }}
            />
            <Typography
                variant='caption'
                sx={{fontWeight: 600, fontSize: '0.7rem', letterSpacing: '0.3px', color, textTransform: 'uppercase', lineHeight: 1}}
            >
                {label}
            </Typography>
        </Box>
    );
}

export default StatusBadge;
