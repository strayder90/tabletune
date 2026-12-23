import {IconButton, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography} from '@mui/material';
import {InfoOutlined} from '@mui/icons-material';

interface FloorCountFieldProps {
    label: string;
    value: 1 | 2;
    onChange: (count: 1 | 2) => void;
    disabled: boolean;
    labelVariant?: 'body1' | 'body2';
    /** Explains the field in a tooltip, for example why it is locked. */
    info?: string;
}

export function FloorCountField({label, value, onChange, disabled, labelVariant = 'body2', info}: FloorCountFieldProps) {
    return <Stack direction='row' sx={{alignItems: 'center', gap: 0.5}}>
        <Typography variant={labelVariant} sx={{flex: 1}}>{label}</Typography>
        <ToggleButtonGroup exclusive size='small' color='primary' aria-label={label} value={value}
            disabled={disabled} onChange={(_, count) => {if (count === 1 || count === 2) onChange(count);}}
            sx={{flexShrink: 0, '& .MuiToggleButton-root': {textTransform: 'none', px: 1.5}}}>
            <ToggleButton value={1}>1 floor</ToggleButton>
            <ToggleButton value={2}>2 floors</ToggleButton>
        </ToggleButtonGroup>
        {info && <Tooltip title={info} placement='top-end' arrow describeChild enterTouchDelay={0} leaveTouchDelay={6000}>
            <IconButton size='small' aria-label={'About ' + label.toLowerCase()}><InfoOutlined fontSize='small'/></IconButton>
        </Tooltip>}
    </Stack>;
}
