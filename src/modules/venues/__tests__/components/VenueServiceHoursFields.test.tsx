import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import VenueServiceHoursFields from '@modules/venues/components/VenueServiceHoursFields';
import {defaultServiceHours} from '@/utils/venue-time';

vi.mock('@modules/app/components/FormTimePicker', () => ({
    default: ({label, value, onChange}: {label: string; value: string; onChange: (_value: string) => void}) => (
        <label>{label}<input type='time' value={value} onChange={(event) => onChange(event.target.value)} /></label>
    ),
}));

describe('VenueServiceHoursFields', () => {
    test('opens a closed day and toggles the temporary closure', () => {
        const onChange = vi.fn();
        const value = {...defaultServiceHours(), monday: []};
        render(<VenueServiceHoursFields value={value} disabled={false} onChange={onChange} />);
        fireEvent.click(screen.getByRole('switch', {name: 'Monday open'}));
        expect(onChange).toHaveBeenCalledWith({...value, monday: [{opens: '08:00', closes: '23:00'}]});
        fireEvent.click(screen.getByRole('switch', {name: 'Venue temporarily closed'}));
        expect(onChange).toHaveBeenCalledWith({...value, closed: true});
    });

    test('edits, adds and removes a period', () => {
        const onChange = vi.fn();
        const value = {...defaultServiceHours(), monday: [{opens: '12:00', closes: '22:00'}]};
        render(<VenueServiceHoursFields value={value} disabled={false} onChange={onChange} />);
        const period = within(screen.getByRole('group', {name: 'Monday period 1'}));
        fireEvent.change(period.getByLabelText('Opens'), {target: {value: '13:00'}});
        expect(onChange).toHaveBeenCalledWith({...value, monday: [{opens: '13:00', closes: '22:00'}]});
        fireEvent.click(screen.getByRole('button', {name: 'Add Monday period'}));
        expect(onChange).toHaveBeenCalledWith({...value, monday: [...value.monday, {opens: '', closes: ''}]});
        fireEvent.click(screen.getByRole('button', {name: 'Remove Monday period 1'}));
        expect(onChange).toHaveBeenCalledWith({...value, monday: []});
    });

    test('a change of the second period of a day leaves the first as it is', () => {
        const onChange = vi.fn();
        const monday = [{opens: '08:00', closes: '11:00'}, {opens: '18:00', closes: '23:00'}];
        const value = {...defaultServiceHours(), monday};
        render(<VenueServiceHoursFields value={value} disabled={false} onChange={onChange} />);
        fireEvent.change(within(screen.getByRole('group', {name: 'Monday period 2'})).getByLabelText('Closes'), {target: {value: '22:00'}});

        expect(onChange).toHaveBeenCalledWith({...value, monday: [monday[0], {opens: '18:00', closes: '22:00'}]});
    });

    test('a venue without saved hours starts from the usual ones', () => {
        const onChange = vi.fn();
        render(<VenueServiceHoursFields value={undefined} disabled={false} onChange={onChange} />);
        fireEvent.click(screen.getByRole('switch', {name: 'Venue temporarily closed'}));

        expect(onChange).toHaveBeenCalledWith({...defaultServiceHours(), closed: true});
    });
});
