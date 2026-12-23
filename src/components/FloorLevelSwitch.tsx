import {Stack, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material';
import LayersRounded from '@mui/icons-material/LayersRounded';

import type {FloorLevel} from '@/utils/floorLevels';

export interface FloorLevelSwitchProps {
    level: FloorLevel;
    onChange: (level: FloorLevel) => void;
    compact?: boolean;
    /** Keeps the small desktop size for the editor toolbar, which has a fixed height. */
    dense?: boolean;
}

export function FloorLevelSwitch({level, onChange, compact, dense}: FloorLevelSwitchProps) {
    return <Stack direction='row' sx={{alignItems: 'center', gap: 0.75, flexShrink: 0, whiteSpace: 'nowrap'}}>
        {!compact && <>
            <LayersRounded sx={{color: 'primary.light', fontSize: 18}}/>
            <Typography variant='body2' sx={{fontWeight: 600, mr: 0.5}}>2 Floors</Typography>
        </>}
        <ToggleButtonGroup exclusive size='small' aria-label='Floor level' value={level}
            onChange={(_, next: FloorLevel | null) => {if (next) onChange(next);}}
            sx={{p: '2px', borderRadius: 6, border: 1, borderColor: 'divider', bgcolor: 'action.hover',
                '& .MuiToggleButtonGroup-grouped': {border: 0, borderRadius: 6, px: compact ? 1 : 1.75, height: dense ? 26 : {xs: 44, md: 26},
                    textTransform: 'none', fontSize: 13, fontWeight: 600,
                    '&.Mui-selected': {color: '#fff', background: 'linear-gradient(110deg,#5B8CFF,#805AF4)'}}}}>
            <ToggleButton value={1}>Floor 1</ToggleButton>
            <ToggleButton value={2}>Floor 2</ToggleButton>
        </ToggleButtonGroup>
    </Stack>;
}
