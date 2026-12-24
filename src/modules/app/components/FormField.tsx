import {useId} from 'react';
import {Stack, TextField} from '@mui/material';
import type {TextFieldProps} from '@mui/material';
import type {SvgIconComponent} from '@mui/icons-material';

import FormFieldLabel from '@modules/app/components/FormFieldLabel';
import {scrollableMenuPaper} from '@utils/mui/thinScrollbar';

export type FormFieldProps = Omit<TextFieldProps, 'label' | 'sx'> & {
    label: string;
    Icon: SvgIconComponent;
    iconColor?: string;
};

/**
 * Text field or select with its label and icon above the input instead of floating inside it.
 * Also works as the input of an `Autocomplete`: spread its `params`.
 */
function FormField({label, Icon, iconColor, id: givenId, slotProps, ...props}: FormFieldProps) {
    const generatedId = useId();
    const id = givenId ?? generatedId;
    const labelId = `${id}-label`;

    return (
        <Stack sx={{minWidth: 0}}>
            {/* A select is not a labelable element; it is named through `labelId` instead. */}
            <FormFieldLabel Icon={Icon} iconColor={iconColor} id={labelId} htmlFor={props.select ? undefined : id} required={props.required}>
                {label}
            </FormFieldLabel>
            <TextField
                {...props}
                id={id}
                fullWidth
                size='small'
                sx={{
                    '& .MuiOutlinedInput-root': {minHeight: 44, borderRadius: '12px'},
                    '& .MuiSelect-select .MuiTypography-root': {color: 'text.primary'},
                    // Browsers paint saved values on a bright background otherwise.
                    '& input:-webkit-autofill': {
                        WebkitBoxShadow: ({palette}) => `0 0 0 100px ${palette.backgroundInput} inset`,
                        WebkitTextFillColor: ({palette}) => palette.text.primary,
                    },
                }}
                slotProps={{
                    ...slotProps,
                    select: {
                        labelId,
                        // Opens upwards: on phones the bottom bar is drawn over menus.
                        MenuProps: {
                            anchorOrigin: {vertical: 'top', horizontal: 'left'},
                            transformOrigin: {vertical: 'bottom', horizontal: 'left'},
                            slotProps: {paper: {sx: scrollableMenuPaper}},
                        },
                        ...slotProps?.select,
                    },
                }}
            />
        </Stack>
    );
}

export default FormField;
