import {useId} from 'react';
import {FormLabel, Stack, TextField} from '@mui/material';
import type {TextFieldProps} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

type StaffFormFieldProps = Omit<TextFieldProps, 'id' | 'label' | 'slotProps' | 'sx'> & {
    label: string;
    Icon: SvgIconComponent;
};

/** Text field or select with its label and icon above the input instead of floating inside it. */
function StaffFormField({label, Icon, ...props}: StaffFormFieldProps) {
    const id = useId();
    const labelId = `${id}-label`;

    return (
        <Stack spacing={0.75} sx={{minWidth: 0}}>
            <Stack direction='row' spacing={1} sx={{alignItems: 'center'}}>
                <Icon sx={{fontSize: 20, color: 'text.primary'}} />
                <FormLabel
                    id={labelId}
                    // A select is not a labelable element; it is named through `labelId` instead.
                    htmlFor={props.select ? undefined : id}
                    required={props.required}
                    sx={{fontSize: '0.85rem', fontWeight: 600, color: 'text.secondary', '&.Mui-focused': {color: 'text.secondary'}}}
                >
                    {label}
                </FormLabel>
            </Stack>
            <TextField
                {...props}
                id={id}
                fullWidth
                size='small'
                sx={{
                    '& .MuiOutlinedInput-root': {minHeight: 44, borderRadius: '12px'},
                    '& .MuiSelect-select .MuiTypography-root': {color: 'text.primary'},
                }}
                slotProps={{
                    select: {
                        labelId,
                        MenuProps: {
                            disablePortal: true,
                            anchorOrigin: {vertical: 'top', horizontal: 'left'},
                            transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                        },
                    },
                }}
            />
        </Stack>
    );
}

export default StaffFormField;
