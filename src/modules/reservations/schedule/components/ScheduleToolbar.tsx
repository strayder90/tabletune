import {useState} from 'react';
import {Box, Button, ButtonGroup, IconButton, MenuItem, Popover, Stack, TextField} from '@mui/material';
import {Add, CalendarViewDay, CalendarViewMonth, CalendarViewWeek, ChevronLeft, ChevronRight, TuneRounded} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';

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
            <Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                <ButtonGroup size='small' variant='outlined' aria-label='Calendar view'>
                    {VIEWS.map(({value, label, icon: Icon}) => (
                        <Button
                            key={value}
                            aria-pressed={view === value}
                            onClick={() => onView(value)}
                            startIcon={<Icon fontSize='small' />}
                            sx={(theme) => view === value ? {
                                background: `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                                color: 'common.white', fontWeight: 700,
                            } : {color: 'text.secondary', bgcolor: 'backgroundSurface'}}
                        >
                            {label}
                        </Button>
                    ))}
                </ButtonGroup>
                <IconButton aria-label='Previous period' onClick={() => onShift(-1)}><ChevronLeft /></IconButton>
                <DatePicker
                    value={dayjs(date)}
                    format='DD/MM/YYYY'
                    onChange={(value) => { if (value?.isValid()) onDate(value.format('YYYY-MM-DD')); }}
                    slotProps={{textField: {size: 'small', 'aria-label': 'Schedule date', sx: {width: 165}}}}
                />
                <IconButton aria-label='Next period' onClick={() => onShift(1)}><ChevronRight /></IconButton>
            </Stack>
            <Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                {levels && <Box data-keep-guest-search><FloorLevelSwitch {...levels}/></Box>}
                <Button variant='outlined' onClick={onToday}>Today</Button>
                <Button variant='outlined' startIcon={<TuneRounded sx={{fontSize: 18}} />} onClick={(event) => setAnchor(event.currentTarget)}
                    sx={(theme) => ({height: '42px', borderRadius: '14px', borderColor: activeFilters ? theme.palette.primary.main : theme.palette.borderPrimary,
                        color: theme.palette.text.secondary, textTransform: 'none', fontWeight: 500, fontSize: '14px', padding: '0 20px',
                        '&:hover': {borderColor: theme.palette.primary.main, backgroundColor: theme.palette.backgroundSurfaceLight}})}>
                    Filters
                </Button>
                {canCreate && (
                    <Button variant='contained' startIcon={<Add />} onClick={onCreate} sx={(theme) => ({
                        background: `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                        color: 'common.white', textTransform: 'none',
                    })}>
                        Add Reservation
                    </Button>
                )}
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
