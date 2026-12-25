import {useState} from 'react';
import {Button, Stack} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';

import FilterSheet from '@modules/app/components/FilterSheet';
import MobileFilterButton from '@modules/app/components/MobileFilterButton';
import ReservationSearch from '@modules/reservations/components/ReservationSearch';
import ReservationWorkDate from '@modules/reservations/components/ReservationWorkDate';

interface SchedulePhoneFiltersProps {
    date: string;
    onDate: (date: string) => void;
    search: string;
    onSearch: (search: string) => void;
    /** Add Reservation stays visible but disabled without it. */
    onCreate?: () => void;
}

/** Filters and Add Reservation above the day on a phone. It stays while another date loads, so the sheet does not close. */
function SchedulePhoneFilters({date, onDate, search, onSearch, onCreate}: SchedulePhoneFiltersProps) {
    const [open, setOpen] = useState(false);

    return (
        <Stack direction='row' spacing={1.5} sx={{minWidth: 0}}>
            <MobileFilterButton testId='schedule-filters-open' expanded={open} onClick={() => setOpen(true)} />
            <Button variant='contained' startIcon={<AddRounded />} disabled={!onCreate} onClick={onCreate} sx={({palette}) => ({
                height: 44, px: 1.25, flexShrink: 0, borderRadius: 1.5, fontSize: '0.75rem', fontWeight: 600, textTransform: 'none', whiteSpace: 'nowrap',
                '& .MuiButton-startIcon': {mr: 0.5},
                '&:not(.Mui-disabled)': {background: palette.gradientPrimary, color: 'common.white'},
            })}>
                Add Reservation
            </Button>
            <FilterSheet title='Scheduler Filters' testId='schedule-filters-sheet' open={open} onClose={() => setOpen(false)}>
                <ReservationSearch value={search} onChange={onSearch} fullWidth sheetMode />
                <ReservationWorkDate date={date} onChange={onDate} fullWidth />
            </FilterSheet>
        </Stack>
    );
}

export default SchedulePhoneFilters;
