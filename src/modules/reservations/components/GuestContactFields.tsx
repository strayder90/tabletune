import {Grid} from '@mui/material';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';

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

/** The database takes no longer name. */
const NAME_LIMIT = {htmlInput: {maxLength: 200}};

/** Shared guest fields for event and restaurant reservation forms. */
function GuestContactFields({hideNames = false, firstName, lastName, phoneNumber, email}: GuestContactFieldsProps) {
    return (
        <>
            {!hideNames && (
                <Grid container spacing={1.5}>
                    <Grid size={{xs: 6}}><FormField {...firstName} label='First Name' Icon={PersonOutlined} slotProps={NAME_LIMIT} required /></Grid>
                    <Grid size={{xs: 6}}><FormField {...lastName} label='Last Name' Icon={PersonOutlined} slotProps={NAME_LIMIT} required /></Grid>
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
