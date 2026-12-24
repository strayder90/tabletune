import {useMediaQuery} from '@mui/material';
import type {Theme} from '@mui/material/styles';
import {CalendarMonthOutlined} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';

import {formPickerSlotProps} from '@modules/app/components/formPickerSlotProps';

const DATE_VALUE = 'YYYY-MM-DD';

interface FormDatePickerProps {
    label: string;
    /** `YYYY-MM-DD`, or empty. */
    value: string;
    onChange: (_value: string) => void;
    options: Parameters<typeof formPickerSlotProps>[1];
}

/** Date field in the style of `FormField`. */
function FormDatePicker({label, value, onChange, options}: FormDatePickerProps) {
    const isMobile = useMediaQuery<Theme>(({breakpoints}) => breakpoints.down('sm'));

    return (
        <DatePicker
            label={label}
            value={value ? dayjs(value, DATE_VALUE) : null}
            onChange={(date) => onChange(date ? date.format(DATE_VALUE) : '')}
            format={isMobile ? 'DD/MM/YY' : 'DD/MMM/YYYY'}
            closeOnSelect
            slotProps={formPickerSlotProps(CalendarMonthOutlined, options)}
        />
    );
}

export default FormDatePicker;
