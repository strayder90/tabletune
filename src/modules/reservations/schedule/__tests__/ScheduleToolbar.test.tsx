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
        const {container} = render(<MemoryRouter><LocalizationProvider dateAdapter={AdapterDayjs}>
            <ScheduleToolbar view='day' date='2026-06-10' filters={{status: 'all'}}
                canCreate intervalMinutes={30} onInterval={vi.fn()} onView={onView} onDate={vi.fn()}
                onShift={onShift} onToday={onToday} onFilters={vi.fn()} onCreate={onCreate} />
        </LocalizationProvider></MemoryRouter>);
        expect(container.querySelector('input[value="10/06/2026"]')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Week'}));
        fireEvent.click(screen.getByRole('button', {name: 'Next period'}));
        fireEvent.click(screen.getByRole('button', {name: 'Today'}));
        fireEvent.click(screen.getByRole('button', {name: 'Add Reservation'}));
        expect(window.getComputedStyle(screen.getByRole('button', {name: 'Add Reservation'})).textTransform).toBe('none');
        fireEvent.click(screen.getByRole('button', {name: 'Filters'}));
        expect(onView).toHaveBeenCalledWith('week');
        expect(onShift).toHaveBeenCalledWith(1);
        expect(onToday).toHaveBeenCalledOnce();
        expect(onCreate).toHaveBeenCalledOnce();
        expect(screen.getByLabelText('Time interval')).toBeInTheDocument();
        expect(screen.queryByLabelText('Table')).not.toBeInTheDocument();
    });

    it('offers table statuses and clears filters', () => {
        const onFilters = vi.fn();
        render(<LocalizationProvider dateAdapter={AdapterDayjs}>
            <ScheduleToolbar view='day' date='2026-06-10' filters={{status: 'reserved'}} canCreate={false}
                intervalMinutes={30} onInterval={vi.fn()} onView={vi.fn()} onDate={vi.fn()} onShift={vi.fn()}
                onToday={vi.fn()} onFilters={onFilters} onCreate={vi.fn()} />
        </LocalizationProvider>);
        fireEvent.click(screen.getByRole('button', {name: 'Filters'}));
        fireEvent.mouseDown(screen.getByRole('combobox', {name: 'Status'}));
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['All statuses', 'Free', 'Reserved', 'Occupied']);
        fireEvent.click(screen.getByRole('option', {name: 'Occupied'}));
        expect(onFilters).toHaveBeenCalledWith({status: 'occupied'});
        fireEvent.click(screen.getByRole('button', {name: 'Clear Filters'}));
        expect(onFilters).toHaveBeenCalledWith({status: 'all'});
    });
});
