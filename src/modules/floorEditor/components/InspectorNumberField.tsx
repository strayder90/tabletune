import {TextField} from '@mui/material';

export function InspectorNumberField({label, value, min, max, step = 1, disabled, onChange}: {
    label: string; value: number; min: number; max: number; step?: number; disabled: boolean; onChange: (value: number) => void;
}) {
    return <TextField key={label + value} fullWidth size='small' type='number' label={label}
        defaultValue={value} disabled={disabled} slotProps={{htmlInput: {min, max, step}}}
        onKeyDown={(event) => {if (event.key === 'Enter') event.currentTarget.querySelector('input')?.blur();}}
        onBlur={(event) => {
            const input = event.target as HTMLInputElement;
            const next = Number(input.value);

            if (!input.value.trim() || !Number.isFinite(next) || next < min || next > max) input.value = String(value);
            else if (next !== value) onChange(next);
        }}/>;
}
