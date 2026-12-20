import dayjs from 'dayjs';
import {TimePicker} from '@mui/x-date-pickers/TimePicker';

import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';

interface FormTimePickerProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    options: Parameters<typeof compactPickerSlotProps>[0];
}

function FormTimePicker({label, value, onChange, options}: FormTimePickerProps) {
    return (
        <TimePicker
            label={label}
            value={value ? dayjs(value, 'HH:mm') : null}
            onChange={(time) => onChange(time?.isValid() ? time.format('HH:mm') : '')}
            ampm={false}
            closeOnSelect
            slotProps={compactPickerSlotProps(options)}
        />
    );
}

export default FormTimePicker;
