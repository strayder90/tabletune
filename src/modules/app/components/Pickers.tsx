import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type {ComponentProps} from 'react';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {DatePicker as MuiDatePicker} from '@mui/x-date-pickers/DatePicker';
import {TimePicker as MuiTimePicker} from '@mui/x-date-pickers/TimePicker';

// The parent parses the initial field value before the provider constructs its adapter.
dayjs.extend(customParseFormat);

// Keep the adapter with the controls so opening a page without a picker never needs it.
export function DatePicker(props: ComponentProps<typeof MuiDatePicker>) {
    return <LocalizationProvider dateAdapter={AdapterDayjs}><MuiDatePicker {...props} /></LocalizationProvider>;
}

export function TimePicker(props: ComponentProps<typeof MuiTimePicker>) {
    return <LocalizationProvider dateAdapter={AdapterDayjs}><MuiTimePicker {...props} /></LocalizationProvider>;
}
