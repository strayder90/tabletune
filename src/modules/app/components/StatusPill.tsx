import {Box, Stack, Typography} from '@mui/material';
import {alpha} from '@mui/material/styles';

interface StatusPillProps {
    label: string;
    color: string;
}

/** Rounded status with a dot, for list cards and details dialogs. */
function StatusPill({label, color}: StatusPillProps) {
    return (
        <Stack direction='row' spacing={1} sx={{
            alignItems: 'center', px: 1.25, py: 0.25, borderRadius: '999px', color,
            bgcolor: alpha(color, 0.12), border: `1px solid ${alpha(color, 0.35)}`,
        }}>
            <Box sx={{width: 8, height: 8, borderRadius: '50%', bgcolor: color}} />
            <Typography variant='caption' sx={{fontWeight: 700, textTransform: 'uppercase', color: 'inherit'}}>{label}</Typography>
        </Stack>
    );
}

export default StatusPill;
