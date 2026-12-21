import {IconButton, Stack} from '@mui/material';
import {ChevronLeft, ChevronRight} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';

import {addLocalDays} from '@/utils/venue-time';

interface ReservationWorkDateProps {
    date: string;
    onChange: (date: string) => void;
}

function ReservationWorkDate({date, onChange}: ReservationWorkDateProps) {
    return <Stack direction='row' spacing={0.5} sx={{alignItems: 'center', minWidth: 0}}>
        <IconButton aria-label='Previous work day' onClick={() => onChange(addLocalDays(date, -1))}><ChevronLeft /></IconButton>
        <DatePicker label='Work date' value={dayjs(date)} format='DD/MM/YYYY' closeOnSelect
            onChange={(value) => { if (value?.isValid()) onChange(value.format('YYYY-MM-DD')); }}
            slotProps={{textField: {size: 'small', sx: {width: 165}}}} />
        <IconButton aria-label='Next work day' onClick={() => onChange(addLocalDays(date, 1))}><ChevronRight /></IconButton>
    </Stack>;
}

export default ReservationWorkDate;
