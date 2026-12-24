import {Box, Stack, Typography} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';
import {alpha} from '@mui/material/styles';

interface StatusPillProps {
    label: string;
    color: string;
    /** Off for a kind or a tag, which is not a status. */
    dot?: boolean;
    /** Off to keep the label as written. */
    uppercase?: boolean;
    /** Takes the place of the dot. */
    Icon?: SvgIconComponent;
}

/** Rounded status, for list cards, tables and details dialogs. */
function StatusPill({label, color, dot = true, uppercase = true, Icon}: StatusPillProps) {
    return (
        <Stack direction='row' spacing={Icon ? 0.5 : 1} sx={{
            display: 'inline-flex', alignItems: 'center', px: 1.25, py: 0.25, borderRadius: '999px', color,
            bgcolor: alpha(color, 0.12), border: `1px solid ${alpha(color, 0.35)}`,
        }}>
            {Icon && <Icon sx={{fontSize: 15}} />}
            {dot && !Icon && <Box sx={{width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: color}} />}
            <Typography variant='caption' sx={{fontWeight: 700, textTransform: uppercase ? 'uppercase' : 'none', color: 'inherit', whiteSpace: 'nowrap'}}>{label}</Typography>
        </Stack>
    );
}

export default StatusPill;
