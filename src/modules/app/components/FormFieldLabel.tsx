import {FormLabel, Stack} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

interface FormFieldLabelProps {
    label: string;
    Icon: SvgIconComponent;
    id?: string;
    htmlFor?: string;
    required?: boolean;
}

/** Icon and label shown above a form control. */
function FormFieldLabel({label, Icon, id, htmlFor, required}: FormFieldLabelProps) {
    return (
        <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
            <Icon sx={{fontSize: 20, color: 'text.primary'}} />
            <FormLabel
                id={id}
                htmlFor={htmlFor}
                required={required}
                sx={{fontSize: '0.85rem', fontWeight: 600, color: 'text.secondary', '&.Mui-focused': {color: 'text.secondary'}}}
            >
                {label}
            </FormLabel>
        </Stack>
    );
}

export default FormFieldLabel;
