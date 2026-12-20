import {useState} from 'react';
import {Button, ButtonGroup, IconButton, MenuItem, Popover, Stack, TextField, Tooltip} from '@mui/material';
import {Add, CalendarViewDay, CalendarViewMonth, CalendarViewWeek, ChevronLeft, ChevronRight, FilterAltOutlined} from '@mui/icons-material';
import {DatePicker} from '@mui/x-date-pickers/DatePicker';
import dayjs from 'dayjs';

import type {ReservationStatus} from '@/types/firestore';
import type {ScheduleTable} from '@modules/reservations/schedule/types';
import type {ScheduleView} from '@modules/reservations/schedule/utils/scheduleLayout';

export interface ScheduleFilters {
    status: ReservationStatus | 'all';
    tableId: string;
}

interface ScheduleToolbarProps {
    view: ScheduleView;
    date: string;
    tables: ScheduleTable[];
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
}

const VIEWS = [
    {value: 'day', label: 'Day', icon: CalendarViewDay},
    {value: 'week', label: 'Week', icon: CalendarViewWeek},
    {value: 'month', label: 'Month', icon: CalendarViewMonth},
] as const;

const STATUSES: ReservationStatus[] = ['pending', 'confirmed', 'arrived', 'checked_in', 'waiting', 'completed', 'cancelled', 'no_show'];

function ScheduleToolbar({view, date, tables, filters, canCreate, intervalMinutes, onInterval, onView, onDate, onShift, onToday, onFilters, onCreate}: ScheduleToolbarProps) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    const activeFilters = filters.status !== 'all' || Boolean(filters.tableId);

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
                    onChange={(value) => { if (value?.isValid()) onDate(value.format('YYYY-MM-DD')); }}
                    slotProps={{textField: {size: 'small', 'aria-label': 'Schedule date', sx: {width: 165}}}}
                />
                <IconButton aria-label='Next period' onClick={() => onShift(1)}><ChevronRight /></IconButton>
            </Stack>
            <Stack direction='row' spacing={1} useFlexGap sx={{alignItems: 'center', flexWrap: 'wrap'}}>
                <Button variant='outlined' onClick={onToday}>Today</Button>
                <Button variant='outlined' color={activeFilters ? 'primary' : 'inherit'} startIcon={<FilterAltOutlined />} onClick={(event) => setAnchor(event.currentTarget)}>
                    Filters
                </Button>
                {canCreate && (
                    <Button variant='contained' startIcon={<Add />} onClick={onCreate} sx={(theme) => ({
                        background: `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
                        color: 'common.white',
                    })}>
                        New reservation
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
                        {STATUSES.map((status) => <MenuItem key={status} value={status}>{status.replaceAll('_', ' ')}</MenuItem>)}
                    </TextField>
                    <TextField select size='small' label='Table' value={filters.tableId} onChange={(event) => onFilters({...filters, tableId: event.target.value})}>
                        <MenuItem value=''>All tables</MenuItem>
                        {tables.map((table) => <MenuItem key={table.id} value={table.id}>{table.label}</MenuItem>)}
                    </TextField>
                    <Tooltip title='Clear schedule filters'>
                        <Button onClick={() => onFilters({status: 'all', tableId: ''})}>Clear filters</Button>
                    </Tooltip>
                </Stack>
            </Popover>
        </Stack>
    );
}

export default ScheduleToolbar;
