import {IconButton, Stack, ToggleButton, ToggleButtonGroup, Tooltip} from '@mui/material';
import {InfoOutlined, LayersOutlined} from '@mui/icons-material';

import FormSection from '@modules/app/components/FormSection';

interface FloorCountFieldProps {
    label: string;
    description: string;
    value: 1 | 2;
    onChange: (_count: 1 | 2) => void;
    disabled: boolean;
    /** Explains the field in a tooltip, for example why it is locked. */
    info?: string;
}

function FloorCountField({label, description, value, onChange, disabled, info}: FloorCountFieldProps) {
    return (
        <FormSection
            title={label}
            description={description}
            Icon={LayersOutlined}
            action={(
                <Stack direction='row' sx={{alignItems: 'center', gap: 0.5, flexShrink: 0}}>
                    <ToggleButtonGroup
                        exclusive
                        size='small'
                        color='primary'
                        aria-label={label}
                        value={value}
                        disabled={disabled}
                        onChange={(_event, count) => {
                            if (count === 1 || count === 2) onChange(count);
                        }}
                        sx={{'& .MuiToggleButton-root': {textTransform: 'none', minHeight: 44, px: 1.25}}}
                    >
                        <ToggleButton value={1}>1 floor</ToggleButton>
                        <ToggleButton value={2}>2 floors</ToggleButton>
                    </ToggleButtonGroup>
                    {info && (
                        <Tooltip title={info} placement='top-end' arrow describeChild enterTouchDelay={0} leaveTouchDelay={6000}>
                            <IconButton size='small' aria-label={`About ${label.toLowerCase()}`}><InfoOutlined fontSize='small' /></IconButton>
                        </Tooltip>
                    )}
                </Stack>
            )}
        />
    );
}

export default FloorCountField;
