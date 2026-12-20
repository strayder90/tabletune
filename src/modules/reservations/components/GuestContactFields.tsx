import {Grid, TextField} from '@mui/material';
import type {TextFieldProps} from '@mui/material';

interface GuestContactFieldsProps {
    hideNames?: boolean;
    firstName: TextFieldProps;
    lastName: TextFieldProps;
    phoneNumber: TextFieldProps;
    email: TextFieldProps;
}

/** Shared guest fields for event and restaurant reservation forms. */
function GuestContactFields({hideNames = false, firstName, lastName, phoneNumber, email}: GuestContactFieldsProps) {
    return (
        <>
            {!hideNames && <Grid container spacing={1.5}>
                <Grid size={{xs: 6}}><TextField {...firstName} label='First Name' fullWidth required size='small' /></Grid>
                <Grid size={{xs: 6}}><TextField {...lastName} label='Last Name' fullWidth required size='small' /></Grid>
            </Grid>}
            <Grid container spacing={1.5}>
                <Grid size={{xs: 12, sm: 6}}><TextField {...phoneNumber} label='Phone Number' fullWidth size='small' placeholder='+1 (555) 000-0000' /></Grid>
                <Grid size={{xs: 12, sm: 6}}><TextField {...email} label='Email' fullWidth size='small' /></Grid>
            </Grid>
        </>
    );
}

export default GuestContactFields;
