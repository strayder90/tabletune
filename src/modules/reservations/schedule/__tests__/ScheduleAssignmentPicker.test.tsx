import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import ScheduleAssignmentPicker from '@modules/reservations/schedule/components/ScheduleAssignmentPicker';

describe('ScheduleAssignmentPicker', () => {
    it('searches, clears on close and opens the selected reservation', async () => {
        const select = vi.fn();
        render(<ScheduleAssignmentPicker bookings={[{id: 'a', guestName: 'Alex Lee', description: '2 guests · 12:00'},
            {id: 'b', guestName: 'Sam Lee', description: '4 guests · 13:00'}]} matchedIds={new Set(['a'])} onSelect={select} />);
        fireEvent.click(screen.getByRole('button', {name: 'Assign reservations'}));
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
