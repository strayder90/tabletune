import {memo} from 'react';
import {Button, IconButton, Stack} from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import dayjs from 'dayjs';

import {DatePicker} from '@modules/app/components/Pickers';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';

interface FloorDateControlsProps {
    date: string;
    /** Without a date it goes back to today. */
    onChange: (date?: string) => void;
}

const ARROW_SX = {flexShrink: 0, width: 44, height: 44};

/** The working day of the restaurant floor, in its filters. */
function FloorDateControls({date, onChange}: FloorDateControlsProps) {
    return (
        <>
            <Button fullWidth variant='outlined' sx={{height: 44, flexShrink: 0}} onClick={() => onChange()}>Today</Button>
            <Stack direction='row' spacing={0.5} sx={{alignItems: 'center', minWidth: 0}}>
                <IconButton aria-label='Previous day' sx={ARROW_SX} onClick={() => onChange(shiftScheduleDate(date, -1))}><ChevronLeft /></IconButton>
                <DatePicker label='Working date' value={dayjs(date)} format='DD/MMM/YYYY' closeOnSelect
                    slotProps={compactPickerSlotProps({disabled: false, error: false, shrinkLabel: true})}
                    onChange={(value) => {
                        if (value?.isValid() && value.format('YYYY-MM-DD') !== date) onChange(value.format('YYYY-MM-DD'));
                    }} />
                <IconButton aria-label='Next day' sx={ARROW_SX} onClick={() => onChange(shiftScheduleDate(date, 1))}><ChevronRight /></IconButton>
            </Stack>
        </>
    );
}

// A date field is slow to draw, and the filters are drawn again for every letter of a search.
export default memo(FloorDateControls);
