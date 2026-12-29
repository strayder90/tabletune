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
    /** Smaller, for use inside a button. */
    dense?: boolean;
}

/** Rounded status, for list cards, tables and details dialogs. */
function StatusPill({label, color, dot = true, uppercase = true, Icon, dense = false}: StatusPillProps) {
    return (
        <Stack direction='row' spacing={Icon || dense ? 0.5 : 1} sx={{
            display: 'inline-flex', alignItems: 'center', px: dense ? 0.75 : 1.25, py: dense ? 0 : 0.25, borderRadius: '999px',
            color: ({palette}) => palette.mode === 'light' ? palette.text.primary : color,
            bgcolor: alpha(color, 0.12), border: `1px solid ${alpha(color, 0.35)}`,
        }}>
            {Icon && <Icon sx={{fontSize: 15}} />}
            {dot && !Icon && <Box sx={{width: dense ? 6 : 8, height: dense ? 6 : 8, borderRadius: '50%', flexShrink: 0, bgcolor: color}} />}
            <Typography variant='caption' sx={{fontWeight: 700, ...(dense && {fontSize: '0.6875rem'}), textTransform: uppercase ? 'uppercase' : 'none', color: 'inherit', whiteSpace: 'nowrap'}}>{label}</Typography>
        </Stack>
    );
}

export default StatusPill;
