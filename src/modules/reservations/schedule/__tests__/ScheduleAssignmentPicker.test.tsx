import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import ScheduleAssignmentPicker from '@modules/reservations/schedule/components/ScheduleAssignmentPicker';

describe('ScheduleAssignmentPicker', () => {
    test('pages three at a time and searches the full list from the first page', () => {
        const bookings = Array.from({length: 7}, (_, index) => ({id: String(index), guestName: `Guest ${index + 1}`,
            time: '12:00', guestsCount: 2}));

        render(<ScheduleAssignmentPicker bookings={bookings} matchedIds={new Set()} onSelect={vi.fn()} />);
        fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
        expect(screen.getAllByRole('button', {name: /Guest \d - 12:00/})).toHaveLength(3);
        expect(screen.getByText('1–3 of 7')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Load more'}));
        expect(screen.getByText('4–6 of 7')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Load more'}));
        expect(screen.getByText('7–7 of 7')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Load more'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Previous'}));
        expect(screen.getByText('4–6 of 7')).toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox', {name: 'Search reservations'}), {target: {value: 'Guest 7'}});
        expect(screen.getByRole('button', {name: 'Guest 7 - 12:00 - 2 guests'})).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Previous'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Load more'})).not.toBeInTheDocument();
        fireEvent.change(screen.getByRole('textbox', {name: 'Search reservations'}), {target: {value: ''}});
        expect(screen.getByText('1–3 of 7')).toBeInTheDocument();
    });

    test('searches, clears on close and opens the selected reservation', async () => {
        const select = vi.fn();
        render(<ScheduleAssignmentPicker bookings={[{id: 'a', guestName: 'Alex Lee', time: '12:00', guestsCount: 2},
            {id: 'b', guestName: 'Sam Lee', time: '13:00', guestsCount: 4}]} matchedIds={new Set(['a'])} onSelect={select} />);
        fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
        expect(screen.getByRole('button', {name: 'Alex Lee - 12:00 - 2 guests'})).toBeInTheDocument();
        const search = screen.getByRole('textbox', {name: 'Search reservations'});
        fireEvent.change(search, {target: {value: 'Nobody'}});
        expect(screen.getByText('No reservations found.')).toBeInTheDocument();
        fireEvent.change(search, {target: {value: 'sam'}});
        fireEvent.click(screen.getByRole('button', {name: /Sam Lee/}));
        expect(select).toHaveBeenCalledWith('b');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
        expect(screen.getByRole('textbox', {name: 'Search reservations'})).toHaveValue('');
    });
});
