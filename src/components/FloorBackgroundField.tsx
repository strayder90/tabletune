import {Box, Stack} from '@mui/material';

import {ColorPickerField} from '@/components/ColorPickerField';

const colors = ['#333333', '#ffffff', '#dddddd', '#aaaaaa', '#666666', '#1a1a1a', '#2d2d2d', '#8b795e',
    '#d5ad80', '#455657', '#1e3a5f', '#3d1e1e', '#1e3d1e', '#4a2d1e'];

interface FloorBackgroundFieldProps {
    label: string;
    value: string;
    disabled: boolean;
    onChange: (color: string) => void;
    onDraftChange?: (raw: string) => void;
    hideLabel?: boolean;
    centered?: boolean;
}

/** Colour picker with quick floor colours, shared by the floor editor and the floor map form. */
export function FloorBackgroundField({label, value, disabled, onChange, onDraftChange, hideLabel, centered}: FloorBackgroundFieldProps) {
    return <Stack spacing={1.5}>
        <ColorPickerField label={label} value={value} disabled={disabled} onChange={onChange} onDraftChange={onDraftChange}
            hideLabel={hideLabel} centered={centered}/>
        <Box sx={{display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 0.6}}>
            {colors.map((hex) => <Box key={hex} component='button' type='button' disabled={disabled}
                aria-label={'Background ' + hex} aria-pressed={value.toLowerCase() === hex}
                onClick={() => {if (value.toLowerCase() !== hex) onChange(hex);}}
                sx={{height: 25, borderRadius: 1, cursor: 'pointer', bgcolor: hex,
                    border: '1px solid', borderColor: 'borderPrimary',
                    outline: value.toLowerCase() === hex ? '2px solid #5B8CFF' : 'none'}}/>)}
        </Box>
    </Stack>;
}
