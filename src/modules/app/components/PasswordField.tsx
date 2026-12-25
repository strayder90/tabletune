import {useState} from 'react';
import {IconButton, InputAdornment} from '@mui/material';
import LockOutlined from '@mui/icons-material/LockOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';

import FormField from '@modules/app/components/FormField';
import type {FormFieldProps} from '@modules/app/components/FormField';

type PasswordFieldProps = Omit<FormFieldProps, 'Icon' | 'type' | 'select' | 'slotProps'> & {
    /** Completes the "Show …" and "Hide …" names of the button; tells several password fields apart. */
    toggleName?: string;
};

/** Password input that starts hidden, with a button to show what was typed. */
function PasswordField({toggleName = 'password', ...props}: PasswordFieldProps) {
    const [visible, setVisible] = useState(false);

    return (
        <FormField
            {...props}
            Icon={LockOutlined}
            type={visible ? 'text' : 'password'}
            slotProps={{
                input: {
                    endAdornment: (
                        <InputAdornment position='end'>
                            <IconButton
                                onClick={() => setVisible((prev) => !prev)}
                                edge='end'
                                aria-label={`${visible ? 'Hide' : 'Show'} ${toggleName}`}
                                sx={{width: 44, height: 44}}
                            >
                                {visible ? <VisibilityOffOutlined /> : <VisibilityOutlined />}
                            </IconButton>
                        </InputAdornment>
                    ),
                },
            }}
        />
    );
}

export default PasswordField;
