import {Stack, ToggleButton, ToggleButtonGroup} from '@mui/material';
import LayersOutlined from '@mui/icons-material/LayersOutlined';

import FormSection from '@modules/app/components/FormSection';
import InfoTooltip from '@modules/app/components/InfoTooltip';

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
                        <InfoTooltip label={`About ${label.toLowerCase()}`}>{info}</InfoTooltip>
                    )}
                </Stack>
            )}
        />
    );
}

export default FloorCountField;
