import {memo} from 'react';
import {Box, Button, IconButton, Stack, Tooltip} from '@mui/material';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import dayjs from 'dayjs';
import {Link} from 'react-router-dom';

import {DatePicker} from '@modules/app/components/Pickers';
import {shiftScheduleDate} from '@modules/reservations/schedule/utils/scheduleLayout';
import {compactPickerSlotProps} from '@utils/mui/compactPickerSlotProps';

interface FloorDateControlsProps {
    date: string;
    /** Without a date it goes back to today. */
    onChange: (date?: string) => void;
    /** Address of the schedule; missing for people who may not open it. */
    schedulePath?: string;
}

/** The working day of the restaurant floor, with the way to its schedule. */
function FloorDateControls({date, onChange, schedulePath}: FloorDateControlsProps) {
    return (
        <Stack direction='row' useFlexGap spacing={{xs: 0.5, sm: 1}} sx={{alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end', width: {xs: '100%', sm: 'auto'}}}>
            <Button variant='outlined' sx={{flex: {xs: '1 0 auto', sm: '0 0 auto'}, px: {xs: 1, sm: 2}}} onClick={() => onChange()}>Today</Button>
            {/* On a phone the date never shrinks below its full text; the schedule button wraps instead. */}
            <Stack direction='row' sx={{alignItems: 'center', flex: {xs: '2 0 212px', sm: '0 0 auto'}, minWidth: 0}}>
                <IconButton aria-label='Previous day' onClick={() => onChange(shiftScheduleDate(date, -1))}><ChevronLeft /></IconButton>
                <Box sx={{width: {xs: 'auto', sm: 170}, flex: {xs: 1, sm: '0 0 auto'}, minWidth: 0,
                    '& .MuiPickersInputBase-root': {px: {xs: 1, sm: 1.75}, fontSize: {xs: '0.875rem', sm: '1rem'}}}}>
                    <DatePicker label='Working date' value={dayjs(date)} format='DD/MMM/YYYY' closeOnSelect
                        slotProps={compactPickerSlotProps({disabled: false, error: false, shrinkLabel: true})}
                        onChange={(value) => {
                            if (value?.isValid() && value.format('YYYY-MM-DD') !== date) onChange(value.format('YYYY-MM-DD'));
                        }} />
                </Box>
                <IconButton aria-label='Next day' onClick={() => onChange(shiftScheduleDate(date, 1))}><ChevronRight /></IconButton>
            </Stack>
            {schedulePath && <Tooltip title='Open schedule' placement='top-end' arrow describeChild slotProps={{tooltip: {sx: {fontSize: '0.8rem'}}}}>
                <IconButton component={Link} to={schedulePath} state={{restaurantScheduleDate: date}} aria-label='Open schedule' sx={{color: 'common.white'}}>
                    <CalendarMonthOutlined sx={{fontSize: 28}} />
                </IconButton>
            </Tooltip>}
        </Stack>
    );
}

// A date field is slow to draw, and the page is drawn again for every table that is opened.
export default memo(FloorDateControls);
