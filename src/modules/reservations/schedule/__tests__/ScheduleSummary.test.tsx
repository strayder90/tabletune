import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {describe, expect, test, vi} from 'vitest';

import ScheduleSummary from '@modules/reservations/schedule/components/ScheduleSummary';

const actions = {onShowGuests: vi.fn(), onShowReservations: vi.fn()};

function FloorDestination() {
    const location = useLocation();

    return <div>{location.pathname}{location.search} {String(location.state?.fromRestaurantSchedule)}</div>;
}

describe('ScheduleSummary', () => {
    test('shows calculated occupancy, status and floor navigation', () => {
        render(<MemoryRouter><ScheduleSummary {...actions} metrics={{reservations: 4, guests: 12, seatedTables: 3, totalTables: 4, occupancy: 75}}
            operatingStatus='closing_soon' floorId='floor' date='2026-01-15' /></MemoryRouter>);
        expect(screen.getByText('12')).toBeInTheDocument();
        expect(screen.getByText('75%')).toBeInTheDocument();
        expect(screen.getByText('3 of 4 seated')).toBeInTheDocument();
        expect(screen.getByText('Closing soon')).toBeInTheDocument();
        expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', '/operations/reservations/floor/floor?date=2026-01-15');
    });

    test('opens the active restaurant floor route when no floor is configured', () => {
        render(<MemoryRouter><ScheduleSummary {...actions} metrics={{reservations: 0, guests: 0, seatedTables: 0, totalTables: 0, occupancy: 0}}
            operatingStatus='unknown' date='2026-01-15' /></MemoryRouter>);
        expect(screen.getByRole('link', {name: /View Floor Plan/})).toHaveAttribute('href', '/operations/reservations/floor?date=2026-01-15');
    });

    test('opens the selected floor and working date with schedule return context', () => {
        render(<MemoryRouter><Routes>
            <Route path='/' element={<ScheduleSummary {...actions} metrics={{reservations: 0, guests: 0, seatedTables: 0, totalTables: 0, occupancy: 0}}
                operatingStatus='open' floorId='floor' date='2026-01-15' />} />
            <Route path='/operations/reservations/floor/:floorId' element={<FloorDestination />} />
        </Routes></MemoryRouter>);
        fireEvent.click(screen.getByRole('link', {name: /View Floor Plan/}));
        expect(screen.getByText('/operations/reservations/floor/floor?date=2026-01-15 true')).toBeInTheDocument();
    });
});
