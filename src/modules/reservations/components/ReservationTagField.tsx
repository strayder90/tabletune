import {MenuItem} from '@mui/material';
import SellOutlined from '@mui/icons-material/SellOutlined';

import FormField from '@modules/app/components/FormField';
import type {FormFieldProps} from '@modules/app/components/FormField';
import {RESERVATION_TAG_OPTIONS} from '@modules/reservations/tagOptions';

type ReservationTagFieldProps = Omit<FormFieldProps, 'label' | 'Icon' | 'select' | 'children' | 'slotProps'>;

/** Tag dropdown shared by the event and restaurant reservation forms. A tag is never required. */
function ReservationTagField(props: ReservationTagFieldProps) {
    return (
        <FormField {...props} select label='Tag' Icon={SellOutlined} slotProps={{select: {displayEmpty: true}}}>
            <MenuItem value=''>No tag</MenuItem>
            {RESERVATION_TAG_OPTIONS.map(({value, label}) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
        </FormField>
    );
}

export default ReservationTagField;
