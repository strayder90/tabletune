import {Stack, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material';
import LayersRounded from '@mui/icons-material/LayersRounded';

import type {FloorLevel} from '@/utils/floorLevels';

export interface FloorLevelSwitchProps {
    level: FloorLevel;
    onChange: (level: FloorLevel) => void;
    /** Adds the "2 Floors" text beside the icon. */
    showLabel?: boolean;
    /** Stretches across the row. */
    fullWidth?: boolean;
    /** As tall as the buttons and fields beside it, for a thumb. */
    large?: boolean;
}

export function FloorLevelSwitch({level, onChange, showLabel, fullWidth, large}: FloorLevelSwitchProps) {
    return <Stack direction='row' sx={{alignItems: 'center', gap: {xs: 0.5, sm: 0.75}, flexShrink: 0, whiteSpace: 'nowrap',
        width: fullWidth ? '100%' : 'auto'}}>
        <LayersRounded sx={{color: 'primary.light', fontSize: 18}}/>
        {showLabel && <Typography variant='body2' sx={{fontWeight: 600, mr: 0.5}}>2 Floors</Typography>}
        <ToggleButtonGroup exclusive size='small' aria-label='Floor level' value={level}
            onChange={(_, next: FloorLevel | null) => {if (next) onChange(next);}}
            sx={{p: '2px', borderRadius: 5, border: 1, borderColor: 'divider', bgcolor: 'action.hover', flex: fullWidth ? 1 : 'none',
                '& .MuiToggleButtonGroup-grouped': {border: 0, borderRadius: 5, px: {xs: 1, sm: 1.75}, height: large ? 38 : {xs: 28, sm: 26},
                    flex: fullWidth ? 1 : 'none', textTransform: 'none', fontSize: {xs: 12, sm: 13}, fontWeight: 600,
                    '&.Mui-selected': {color: '#fff', background: 'linear-gradient(110deg,#5B8CFF,#805AF4)'}}}}>
            <ToggleButton value={1}>Floor 1</ToggleButton>
            <ToggleButton value={2}>Floor 2</ToggleButton>
        </ToggleButtonGroup>
    </Stack>;
}
