import {Stack, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material';

interface FloorCountFieldProps {
    label: string;
    value: 1 | 2;
    onChange: (count: 1 | 2) => void;
    disabled: boolean;
}

export function FloorCountField({label, value, onChange, disabled}: FloorCountFieldProps) {
    return <Stack direction='row' sx={{alignItems: 'center', justifyContent: 'space-between', gap: 1}}>
        <Typography variant='body2'>{label}</Typography>
        <ToggleButtonGroup exclusive size='small' color='primary' aria-label={label} value={value}
            disabled={disabled} onChange={(_, count) => {if (count === 1 || count === 2) onChange(count);}}
            sx={{flexShrink: 0, '& .MuiToggleButton-root': {textTransform: 'none', px: 1.5}}}>
            <ToggleButton value={1}>1 floor</ToggleButton>
            <ToggleButton value={2}>2 floors</ToggleButton>
        </ToggleButtonGroup>
    </Stack>;
}
