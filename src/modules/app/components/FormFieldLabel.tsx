import type {ReactNode} from 'react';
import {FormLabel, Stack} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface FormFieldLabelProps {
    Icon?: SvgIconComponent;
    iconColor?: string;
    id?: string;
    htmlFor?: string;
    required?: boolean;
    children?: ReactNode;
}

/** Icon and label shown above a form control. Also fits the `inputLabel` slot of the date and time fields. */
function FormFieldLabel({Icon, iconColor = 'text.primary', id, htmlFor, required, children}: FormFieldLabelProps) {
    return (
        <Stack direction='row' spacing={1} sx={{alignItems: 'center', mb: 0.75}}>
            {Icon && <Icon sx={{fontSize: 20, color: iconColor}} />}
            <FormLabel
                id={id}
                htmlFor={htmlFor}
                required={required}
                sx={{fontSize: '0.85rem', fontWeight: 600, color: 'text.secondary', '&.Mui-focused': {color: 'text.secondary'}}}
            >
                {children}
            </FormLabel>
        </Stack>
    );
}

export default FormFieldLabel;
