import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import VenueServiceHoursFields, {emptyServiceHours} from '@modules/venues/components/VenueServiceHoursFields';

describe('VenueServiceHoursFields', () => {
    it('adds periods and toggles closure', () => {
        const onChange = vi.fn();
        render(<VenueServiceHoursFields disabled={false} onChange={onChange} />);
        fireEvent.click(screen.getByRole('button', {name: 'Add monday hours'}));
        expect(onChange).toHaveBeenCalledWith({...emptyServiceHours(), monday: [{opens: '', closes: ''}]});
        fireEvent.click(screen.getByRole('switch', {name: 'Venue temporarily closed'}));
        expect(onChange).toHaveBeenCalledWith({...emptyServiceHours(), closed: true});
    });

    it('edits and removes a period', () => {
        const onChange = vi.fn();
        const value = {...emptyServiceHours(), monday: [{opens: '12:00', closes: '22:00'}]};
        render(<VenueServiceHoursFields value={value} disabled={false} onChange={onChange} />);
        fireEvent.change(screen.getByLabelText('monday opens'), {target: {value: '13:00'}});
        expect(onChange).toHaveBeenCalledWith({...value, monday: [{opens: '13:00', closes: '22:00'}]});
        fireEvent.click(screen.getByRole('button', {name: 'Remove'}));
        expect(onChange).toHaveBeenCalledWith({...value, monday: []});
    });
});
