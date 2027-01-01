import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import SchedulePeriodOverview from '@modules/reservations/schedule/components/SchedulePeriodOverview';
import {schedulePeriodDates} from '@modules/reservations/schedule/utils/scheduleLayout';
import {ThemeProvider} from '@utils/mui';

describe('SchedulePeriodOverview', () => {
    test('opens the selected day from a week overview', () => {
        const onSelect = vi.fn();
        render(<SchedulePeriodOverview dates={schedulePeriodDates('2026-06-10', 'week')} selectedDate='2026-06-10'
            reservations={[]} tables={[]} onSelect={onSelect} />);
        fireEvent.click(screen.getByRole('button', {name: 'Open 2026-06-10, 0 reservations'}));
        expect(onSelect).toHaveBeenCalledWith('2026-06-10');
    });

    test('uses the shared status colors for week and month totals', () => {
        render(<ThemeProvider><SchedulePeriodOverview dates={schedulePeriodDates('2026-06-10', 'month')}
            selectedDate='2026-06-10' reservations={[]} tables={[]} onSelect={vi.fn()} /></ThemeProvider>);
        expect(screen.getAllByText('0 reservations')[0]).toHaveStyle({color: '#8B5CF6'});
        expect(screen.getAllByText('0 guests')[0]).toHaveStyle({color: '#22C55E'});
        expect(screen.getAllByText('0 seated')[0]).toHaveStyle({color: '#F59E0B'});
    });

    test('outlines only the days on which the search found a guest', () => {
        render(<SchedulePeriodOverview dates={schedulePeriodDates('2026-06-10', 'week')} selectedDate='2026-06-10' reservations={[]} tables={[]}
            matchedDates={new Set(['2026-06-11'])} onSelect={vi.fn()} />);
        const outline = (date: string) => getComputedStyle(screen.getByRole('button', {name: `Open ${date}, 0 reservations`})).boxShadow;

        expect(outline('2026-06-11')).toContain('inset');
        expect(outline('2026-06-10')).not.toContain('inset');
    });
});
