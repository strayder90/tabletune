import {fireEvent, render, screen} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {MemoryRouter} from 'react-router-dom';
import {describe, expect, it, vi} from 'vitest';

import ScheduleToolbar from '@modules/reservations/schedule/components/ScheduleToolbar';

describe('ScheduleToolbar', () => {
    it('navigates views and dates and opens filters', () => {
        const onView = vi.fn();
        const onShift = vi.fn();
        const onToday = vi.fn();
        const onCreate = vi.fn();
        render(<MemoryRouter><LocalizationProvider dateAdapter={AdapterDayjs}>
            <ScheduleToolbar view='day' date='2026-06-10' tables={[]} filters={{status: 'all', tableId: ''}}
                canCreate intervalMinutes={30} onInterval={vi.fn()} onView={onView} onDate={vi.fn()}
                onShift={onShift} onToday={onToday} onFilters={vi.fn()} onCreate={onCreate} />
        </LocalizationProvider></MemoryRouter>);
        fireEvent.click(screen.getByRole('button', {name: 'Week'}));
        fireEvent.click(screen.getByRole('button', {name: 'Next period'}));
        fireEvent.click(screen.getByRole('button', {name: 'Today'}));
        fireEvent.click(screen.getByRole('button', {name: 'New reservation'}));
        fireEvent.click(screen.getByRole('button', {name: 'Filters'}));
        expect(onView).toHaveBeenCalledWith('week');
        expect(onShift).toHaveBeenCalledWith(1);
        expect(onToday).toHaveBeenCalledOnce();
        expect(onCreate).toHaveBeenCalledOnce();
        expect(screen.getByLabelText('Time interval')).toBeInTheDocument();
    });
});
