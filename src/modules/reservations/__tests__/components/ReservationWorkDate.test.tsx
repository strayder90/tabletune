import {fireEvent, render, screen, within} from '@testing-library/react';
import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {expect, test, vi} from 'vitest';

import ReservationWorkDate from '@modules/reservations/components/ReservationWorkDate';

test('moves across month boundaries using local calendar dates', () => {
    const change = vi.fn();
    render(<LocalizationProvider dateAdapter={AdapterDayjs}><ReservationWorkDate date='2026-12-31' onChange={change} /></LocalizationProvider>);

    fireEvent.click(screen.getByRole('button', {name: 'Next work day'}));
    expect(change).toHaveBeenLastCalledWith('2027-01-01');
    fireEvent.click(screen.getByRole('button', {name: 'Previous work day'}));
    expect(change).toHaveBeenLastCalledWith('2026-12-30');
});

test('opens the calendar and takes the day that is picked', async () => {
    const change = vi.fn();
    render(<LocalizationProvider dateAdapter={AdapterDayjs}><ReservationWorkDate date='2026-12-31' onChange={change} /></LocalizationProvider>);

    fireEvent.click(screen.getByTestId('CalendarMonthOutlinedIcon'));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('gridcell', {name: '24'}));
    expect(change).toHaveBeenLastCalledWith('2026-12-24');
});

test('takes a date that is typed, and ignores one that is not finished', () => {
    const change = vi.fn();
    const {container} = render(<LocalizationProvider dateAdapter={AdapterDayjs}><ReservationWorkDate date='2026-12-31' onChange={change} /></LocalizationProvider>);
    const input = container.querySelector('input')!;

    fireEvent.change(input, {target: {value: '15/06/2026'}});
    expect(change).toHaveBeenLastCalledWith('2026-06-15');
    change.mockClear();
    fireEvent.change(input, {target: {value: ''}});
    expect(change).not.toHaveBeenCalled();
});
