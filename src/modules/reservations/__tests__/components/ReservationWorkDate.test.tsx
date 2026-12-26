import {fireEvent, render, screen} from '@testing-library/react';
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
