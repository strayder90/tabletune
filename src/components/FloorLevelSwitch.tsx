import {Stack, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material';
import LayersRounded from '@mui/icons-material/LayersRounded';

import type {FloorLevel} from '@/utils/floorLevels';

export interface FloorLevelSwitchProps {
    level: FloorLevel;
    onChange: (level: FloorLevel) => void;
    /** Shows only the buttons on phones, for rows shared with other controls. */
    compact?: boolean;
    /** Stretches across the row on phones. */
    fullWidth?: boolean;
}

export function FloorLevelSwitch({level, onChange, compact, fullWidth}: FloorLevelSwitchProps) {
    const labelDisplay = compact ? {xs: 'none', sm: 'block'} : 'block';

    return <Stack direction='row' sx={{alignItems: 'center', gap: 0.75, flexShrink: 0, whiteSpace: 'nowrap',
        width: fullWidth ? {xs: '100%', sm: 'auto'} : 'auto'}}>
        <LayersRounded sx={{color: 'primary.light', fontSize: 18, display: labelDisplay}}/>
        <Typography variant='body2' sx={{fontWeight: 600, mr: 0.5, fontSize: {xs: 13, sm: 14}, display: labelDisplay}}>2 Floors</Typography>
        <ToggleButtonGroup exclusive size='small' aria-label='Floor level' value={level}
            onChange={(_, next: FloorLevel | null) => {if (next) onChange(next);}}
            sx={{p: '2px', borderRadius: 5, border: 1, borderColor: 'divider', bgcolor: 'action.hover', flex: fullWidth ? {xs: 1, sm: 'none'} : 'none',
                '& .MuiToggleButtonGroup-grouped': {border: 0, borderRadius: 5, px: {xs: 1.25, sm: 1.75}, height: {xs: 28, sm: 26},
                    flex: fullWidth ? {xs: 1, sm: 'none'} : 'none', textTransform: 'none', fontSize: {xs: 12, sm: 13}, fontWeight: 600,
                    '&.Mui-selected': {color: '#fff', background: 'linear-gradient(110deg,#5B8CFF,#805AF4)'}}}}>
            <ToggleButton value={1}>Floor 1</ToggleButton>
            <ToggleButton value={2}>Floor 2</ToggleButton>
        </ToggleButtonGroup>
    </Stack>;
}
