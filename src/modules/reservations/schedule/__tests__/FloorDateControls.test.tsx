import {LocalizationProvider} from '@mui/x-date-pickers/LocalizationProvider';
import {AdapterDayjs} from '@mui/x-date-pickers/AdapterDayjs';
import {fireEvent, render, screen} from '@testing-library/react';
import dayjs from 'dayjs';
import {expect, test, vi} from 'vitest';

import FloorDateControls from '@modules/reservations/schedule/components/FloorDateControls';

const day = dayjs().date(15);
const iso = (date: dayjs.Dayjs) => date.format('YYYY-MM-DD');

test('goes one day back or forward, to a typed day and back to today', () => {
    const change = vi.fn();
    render(<LocalizationProvider dateAdapter={AdapterDayjs}><FloorDateControls date={iso(day)} onChange={change}/></LocalizationProvider>);
    const typed = (date: dayjs.Dayjs) => fireEvent.change(screen.getByRole('textbox', {hidden: true}), {target: {value: date.format('DD/MMM/YYYY')}});

    fireEvent.click(screen.getByRole('button', {name: 'Previous day'}));
    fireEvent.click(screen.getByRole('button', {name: 'Next day'}));
    typed(day.add(2, 'day'));
    fireEvent.click(screen.getByRole('button', {name: 'Today'}));
    expect(change.mock.calls).toEqual([[iso(day.subtract(1, 'day'))], [iso(day.add(1, 'day'))], [iso(day.add(2, 'day'))], []]);
});

test('a date that is not finished, or the same one again, does not load the floor again', () => {
    const change = vi.fn();
    render(<LocalizationProvider dateAdapter={AdapterDayjs}><FloorDateControls date={iso(day)} onChange={change}/></LocalizationProvider>);
    const field = screen.getByRole('textbox', {hidden: true});

    fireEvent.change(field, {target: {value: 'DD/MMM/' + day.year()}});
    fireEvent.change(field, {target: {value: day.format('DD/MMM/YYYY')}});
    expect(change).not.toHaveBeenCalled();
});
