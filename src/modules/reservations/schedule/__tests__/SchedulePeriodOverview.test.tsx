import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import SchedulePeriodOverview from '@modules/reservations/schedule/components/SchedulePeriodOverview';
import {schedulePeriodDates} from '@modules/reservations/schedule/utils/scheduleLayout';

describe('SchedulePeriodOverview', () => {
    it('opens the selected day from a week overview', () => {
        const onSelect = vi.fn();
        render(<SchedulePeriodOverview dates={schedulePeriodDates('2026-06-10', 'week')} selectedDate='2026-06-10'
            reservations={[]} tables={[]} onSelect={onSelect} />);
        fireEvent.click(screen.getByRole('button', {name: 'Open 2026-06-10, 0 reservations'}));
        expect(onSelect).toHaveBeenCalledWith('2026-06-10');
    });
});
