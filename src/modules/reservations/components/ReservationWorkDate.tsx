import {IconButton, Stack} from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import dayjs from 'dayjs';

import {DatePicker} from '@modules/app/components/Pickers';
import {addLocalDays} from '@/utils/venue-time';

interface ReservationWorkDateProps {
    date: string;
    onChange: (date: string) => void;
    /** Stretches across the row, for the filter sheet on phones. */
    fullWidth?: boolean;
}

function ReservationWorkDate({date, onChange, fullWidth = false}: ReservationWorkDateProps) {
    const arrowSx = {flexShrink: 0, ...(fullWidth && {width: 44, height: 44})};

    return <Stack direction='row' spacing={0.5} sx={{alignItems: 'center', minWidth: 0, width: fullWidth ? '100%' : undefined}}>
        <IconButton aria-label='Previous work day' sx={arrowSx} onClick={() => onChange(addLocalDays(date, -1))}><ChevronLeft /></IconButton>
        <DatePicker label='Work date' value={dayjs(date)} format='DD/MM/YYYY' closeOnSelect
            onChange={(value) => { if (value?.isValid()) onChange(value.format('YYYY-MM-DD')); }}
            slotProps={{textField: {size: 'small', sx: fullWidth ? {flex: 1, minWidth: 0} : {width: 165}}}} />
        <IconButton aria-label='Next work day' sx={arrowSx} onClick={() => onChange(addLocalDays(date, 1))}><ChevronRight /></IconButton>
    </Stack>;
}

export default ReservationWorkDate;
