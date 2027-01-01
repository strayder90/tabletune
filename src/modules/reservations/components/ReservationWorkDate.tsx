import {useState} from 'react';
import {alpha, Box, IconButton, Stack} from '@mui/material';
import type {Theme} from '@mui/material/styles';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import dayjs from 'dayjs';

import {DatePicker} from '@modules/app/components/Pickers';
import {addLocalDays} from '@/utils/venue-time';

interface ReservationWorkDateProps {
    date: string;
    onChange: (date: string) => void;
    /** Stretches across the row, for the filter sheet on phones. */
    fullWidth?: boolean;
}

const arrowSx = {
    flexShrink: 0, width: 44, height: 44, color: 'text.secondary', border: 1, borderColor: 'borderPrimary', bgcolor: 'backgroundSurface',
    '&:hover': {color: 'text.primary', bgcolor: 'backgroundSurfaceLight'},
};

/** The border runs from blue to purple, and glows while somebody types a date. */
const frameSx = ({palette, transitions}: Theme) => ({
    display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0, height: 52, pl: 0.75, borderRadius: '16px', border: '1.5px solid transparent',
    background: `linear-gradient(${palette.backgroundSurface}, ${palette.backgroundSurface}) padding-box, ${palette.gradientPrimary} border-box`,
    transition: transitions.create('box-shadow', {duration: transitions.duration.shortest}),
    '&:hover, &:focus-within': {boxShadow: `0 0 0 3px ${alpha(palette.primary.main, 0.22)}`},
});

/** The label stands above the date, inside the frame, and a line sets the arrow apart. */
const fieldSx = {
    flex: 1, minWidth: 0,
    '& .MuiInputLabel-root, & .MuiInputLabel-root.Mui-focused': {
        position: 'static', transform: 'none', fontSize: 11, lineHeight: 1.3, color: 'text.secondary',
    },
    '& .MuiPickersInputBase-root': {position: 'static', mt: '0 !important', fontSize: 15, fontWeight: 700, color: 'text.primary'},
    '& .MuiPickersInputBase-sectionsContainer': {py: 0, lineHeight: 1.35},
    '& .MuiInputAdornment-root': {
        position: 'absolute', right: 0, top: '50%', transform: 'translateY(-50%)', height: 48, maxHeight: 'none', m: 0, px: 0.25,
        '&::before': {content: '""', width: '1px', height: 26, bgcolor: 'borderPrimary'},
    },
    '& .MuiInputAdornment-root .MuiIconButton-root': {width: 44, height: 44, m: 0, color: 'text.primary'},
} as const;

function ReservationWorkDate({date, onChange, fullWidth = false}: ReservationWorkDateProps) {
    const [open, setOpen] = useState(false);

    return <Stack direction='row' spacing={1} sx={{alignItems: 'center', minWidth: 0, width: fullWidth ? '100%' : undefined}}>
        <IconButton aria-label='Previous work day' sx={arrowSx} onClick={() => onChange(addLocalDays(date, -1))}><ChevronLeft /></IconButton>
        <Box sx={[frameSx, fullWidth ? {flex: 1} : {width: 212}]}>
            {/* Only for the finger and the mouse: the arrow at the other end does the same for everybody. */}
            <Box aria-hidden onClick={() => setOpen(true)} sx={{
                display: 'grid', placeItems: 'center', flexShrink: 0, width: 36, height: 36, borderRadius: '11px', color: 'common.white', cursor: 'pointer',
                background: ({palette}) => palette.gradientPrimary,
            }}>
                <CalendarMonthOutlined sx={{fontSize: 21}} />
            </Box>
            <DatePicker label='Work date' value={dayjs(date)} format='DD/MM/YYYY' closeOnSelect open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
                onChange={(value) => { if (value?.isValid()) onChange(value.format('YYYY-MM-DD')); }}
                slots={{openPickerIcon: KeyboardArrowDownRounded}}
                slotProps={{textField: {variant: 'standard', sx: fieldSx, slotProps: {input: {disableUnderline: true}, inputLabel: {shrink: true}}}}} />
        </Box>
        <IconButton aria-label='Next work day' sx={arrowSx} onClick={() => onChange(addLocalDays(date, 1))}><ChevronRight /></IconButton>
    </Stack>;
}

export default ReservationWorkDate;
