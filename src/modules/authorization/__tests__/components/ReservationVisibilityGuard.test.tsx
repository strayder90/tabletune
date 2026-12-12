import React from 'react';
import {render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import ReservationVisibilityGuard from '@modules/authorization/components/ReservationVisibilityGuard';

const mockUseReservation = vi.hoisted(() => vi.fn());
const mockUseEvent = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservation: mockUseReservation,
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: mockUseEvent,
}));

function renderGuard(initialEntry = '/reservations/reservation-1') {
    return render(
        <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
                <Route element={<ReservationVisibilityGuard />}>
                    <Route path='/reservations/:reservationId' element={<div>Visible Reservation Content</div>} />
                </Route>
                <Route path='/operations/reservations' element={<div>Reservations List</div>} />
            </Routes>
        </MemoryRouter>
    );
}

describe('ReservationVisibilityGuard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders reservation content while linked event is visible', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: 'event-1'},
            isLoading: false,
        });
        mockUseEvent.mockReturnValue({data: {id: 'event-1', status: 'confirmed'}, isLoading: false});

        renderGuard();

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
    });

    test('redirects when the reservation links to a hidden draft event', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: 'event-1'},
            isLoading: false,
        });
        mockUseEvent.mockReturnValue({data: null, isLoading: false});

        renderGuard();

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
    });

    test('shows loading while reservation or linked event visibility is resolving', () => {
        mockUseReservation.mockReturnValue({data: null, isLoading: true});
        mockUseEvent.mockReturnValue({data: undefined, isLoading: false});

        renderGuard();

        expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    });
});
