import {useState} from 'react';
import {Button, IconButton, MenuItem, Popover, Stack, TextField} from '@mui/material';
import Add from '@mui/icons-material/Add';
import CalendarViewDay from '@mui/icons-material/CalendarViewDay';
import CalendarViewMonth from '@mui/icons-material/CalendarViewMonth';
import CalendarViewWeek from '@mui/icons-material/CalendarViewWeek';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import FilterAltOutlined from '@mui/icons-material/FilterAltOutlined';
import dayjs from 'dayjs';

import {DatePicker} from '@modules/app/components/Pickers';
import {FloorLevelSwitch, type FloorLevelSwitchProps} from '@/components/FloorLevelSwitch';
import type {TableStatus} from '@/types/firestore';
import type {ScheduleView} from '@modules/reservations/schedule/utils/scheduleLayout';

export interface ScheduleFilters {
    status: TableStatus | 'all';
}

interface ScheduleToolbarProps {
    view: ScheduleView;
    date: string;
    filters: ScheduleFilters;
    /** Add Reservation stays visible but disabled without it. */
    canCreate: boolean;
    intervalMinutes: number;
    onInterval: (minutes: number) => void;
    onView: (view: ScheduleView) => void;
    onDate: (date: string) => void;
    onShift: (direction: -1 | 1) => void;
    onToday: () => void;
    onFilters: (filters: ScheduleFilters) => void;
    onCreate: () => void;
    levels?: FloorLevelSwitchProps;
}

const PILL_RADIUS = '999px';

const pillButtonSx = {
    flex: {xs: 1, sm: 'none'},
    minHeight: {xs: 44, sm: 40},
    px: 2,
    borderRadius: PILL_RADIUS,
    borderColor: 'glassBorder',
    bgcolor: 'glassBackground',
    fontSize: 14,
    whiteSpace: 'nowrap',
} as const;

const VIEWS = [
    {value: 'day', label: 'Day', icon: CalendarViewDay},
    {value: 'week', label: 'Week', icon: CalendarViewWeek},
    {value: 'month', label: 'Month', icon: CalendarViewMonth},
] as const;

const STATUSES: {value: TableStatus; label: string}[] = [
    {value: 'free', label: 'Free'}, {value: 'reserved', label: 'Reserved'}, {value: 'occupied', label: 'Occupied'},
];

function ScheduleToolbar({view, date, filters, canCreate, intervalMinutes, onInterval, onView, onDate, onShift, onToday, onFilters, onCreate, levels}: ScheduleToolbarProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const activeFilters = filters.status !== 'all';

    return (
        <Stack direction={{xs: 'column', lg: 'row'}} spacing={1.5} sx={{justifyContent: 'space-between', alignItems: {lg: 'center'}}}>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1} sx={{alignItems: {sm: 'center'}}}>
                <Stack direction='row' role='group' aria-label='Calendar view'
                    sx={{p: '3px', borderRadius: PILL_RADIUS, border: 1, borderColor: 'glassBorder', bgcolor: 'glassBackground'}}>
                    {VIEWS.map(({value, label, icon: Icon}) => (
                        <Button
                            key={value}
                            aria-pressed={view === value}
                            onClick={() => onView(value)}
                            startIcon={<Icon />}
                            sx={(theme) => ({
                                flex: {xs: 1, sm: 'none'}, minHeight: {xs: 44, sm: 34}, px: 1.75, borderRadius: PILL_RADIUS, fontSize: 13, fontWeight: 600,
                                ...(view === value
                                    ? {background: theme.palette.gradientPrimary, color: 'common.white'}
                                    : {color: 'text.secondary', '&:hover': {bgcolor: 'backgroundSurfaceLight'}}),
                            })}
                        >
                            {label}
                        </Button>
                    ))}
                </Stack>
                <Stack direction='row' sx={{alignItems: 'center'}}>
                    <IconButton aria-label='Previous period' onClick={() => onShift(-1)} sx={{width: 44, height: 44}}><ChevronLeft /></IconButton>
                    <DatePicker
                        value={dayjs(date)}
                        format='MMM DD, YYYY'
                        onChange={(value) => { if (value?.isValid()) onDate(value.format('YYYY-MM-DD')); }}
                        slotProps={{
                            field: {openPickerButtonPosition: 'start'},
                            textField: {
                                size: 'small', 'aria-label': 'Schedule date',
                                sx: {
                                    width: {sm: 168}, flex: {xs: 1, sm: 'none'},
                                    '& .MuiPickersInputBase-root': {height: {xs: 44, sm: 42}, borderRadius: '14px', bgcolor: 'glassBackground', fontSize: 14},
                                    '& .MuiPickersOutlinedInput-notchedOutline': {borderColor: 'glassBorder'},
                                },
                            },
                        }}
                    />
                    <IconButton aria-label='Next period' onClick={() => onShift(1)} sx={{width: 44, height: 44}}><ChevronRight /></IconButton>
                </Stack>
            </Stack>
            <Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                {levels && <FloorLevelSwitch {...levels} />}
                <Button variant='outlined' onClick={onToday} sx={{...pillButtonSx, fontWeight: 700}}>Today</Button>
                <Button variant='outlined' startIcon={<FilterAltOutlined />} onClick={(event) => setAnchor(event.currentTarget)}
                    sx={{...pillButtonSx, color: 'text.primary', textTransform: 'none', ...(activeFilters && {borderColor: 'primary.main'})}}>
                    Filters
                </Button>
                <Button variant='contained' startIcon={<Add />} disabled={!canCreate} onClick={onCreate} sx={(theme) => ({
                    ...pillButtonSx, flex: {xs: '1 0 100%', sm: 'none'}, border: 0, textTransform: 'none', boxShadow: 'none',
                    '&:not(.Mui-disabled)': {background: theme.palette.gradientPrimary, color: 'common.white'},
                })}>
                    Add Reservation
                </Button>
            </Stack>
            <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{vertical: 'bottom', horizontal: 'left'}}>
                <Stack spacing={2} sx={{p: 2, minWidth: 240}}>
                    <TextField select size='small' label='Time interval' value={intervalMinutes} onChange={(event) => onInterval(Number(event.target.value))}>
                        {[15, 30, 60].map((minutes) => <MenuItem key={minutes} value={minutes}>{minutes} minutes</MenuItem>)}
                    </TextField>
                    <TextField select size='small' label='Status' value={filters.status} onChange={(event) => onFilters({...filters, status: event.target.value as ScheduleFilters['status']})}>
                        <MenuItem value='all'>All statuses</MenuItem>
                        {STATUSES.map(({value, label}) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
                    </TextField>
                    <Button variant='outlined' onClick={() => onFilters({status: 'all'})}>Clear Filters</Button>
                </Stack>
            </Popover>
        </Stack>
    );
}

export default ScheduleToolbar;
