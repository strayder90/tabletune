import {Grid} from '@mui/material';
import {EmailOutlined, PersonOutlined, PhoneOutlined} from '@mui/icons-material';

import FormField from '@modules/app/components/FormField';
import type {FormFieldProps} from '@modules/app/components/FormField';

type ContactFieldProps = Omit<FormFieldProps, 'label' | 'Icon'>;

interface GuestContactFieldsProps {
    hideNames?: boolean;
    firstName: ContactFieldProps;
    lastName: ContactFieldProps;
    phoneNumber: ContactFieldProps;
    email: ContactFieldProps;
}

/** Shared guest fields for event and restaurant reservation forms. */
function GuestContactFields({hideNames = false, firstName, lastName, phoneNumber, email}: GuestContactFieldsProps) {
    return (
        <>
            {!hideNames && (
                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}><FormField {...firstName} label='First Name' Icon={PersonOutlined} required /></Grid>
                    <Grid size={{xs: 6}}><FormField {...lastName} label='Last Name' Icon={PersonOutlined} required /></Grid>
                </Grid>
            )}
            <Grid container spacing={1.5}>
                <Grid size={{xs: 12, sm: 6}}>
                    <FormField {...phoneNumber} label='Phone Number' Icon={PhoneOutlined} type='tel' />
                </Grid>
                <Grid size={{xs: 12, sm: 6}}>
                    <FormField {...email} label='Email' Icon={EmailOutlined} slotProps={{htmlInput: {inputMode: 'email'}}} />
                </Grid>
            </Grid>
        </>
    );
}

export default GuestContactFields;
