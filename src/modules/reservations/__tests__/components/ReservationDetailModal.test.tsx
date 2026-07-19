import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {BrowserRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import ReservationDetailModal from '@modules/reservations/components/ReservationDetailModal';
import type {ReservationDisplayData} from '@modules/reservations/types';

const mockReservation: ReservationDisplayData = {
    id: 'res-001',
    eventId: 'event-1',
    tableId: 'table-001',
    time: '20:30',
    guestName: 'John Doe',
    guestPhone: '+447700900000',
    guestEmail: 'john@example.com',
    guestTags: ['VIP'],
    tableLabel: 'Table abc123',
    partySize: 4,
    status: 'confirmed',
    notes: 'Birthday celebration',
    createdAt: '2026-06-15T20:30:00.000Z',
    guestsCount: 4,
    date: '15/06/2026',
    reservationNumber: 'res-001',
};

const mockReservationNoNotes: ReservationDisplayData = {
    ...mockReservation,
    notes: '',
};

function renderModal(
    open: boolean,
    reservation: ReservationDisplayData | null,
    onClose?: () => void
) {
    return render(
        <BrowserRouter>
            <ThemeProvider>
                <ReservationDetailModal
                    open={open}
                    reservation={reservation}
                    onClose={onClose ?? vi.fn()}
                />
            </ThemeProvider>
        </BrowserRouter>,
    );
}

describe('ReservationDetailModal', () => {
    test('renders nothing when reservation is null', () => {
        const {container} = renderModal(true, null);

        // Dialog should not be rendered when reservation is null
        expect(container.textContent).toBe('');
    });

    test('renders nothing when reservation is null even if open is true', () => {
        const {container} = renderModal(true, null);

        expect(container.textContent).toBe('');
    });

    test('displays guest info section', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Guest')).toBeInTheDocument();
        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('+447700900000')).toBeInTheDocument();
        expect(screen.getByText('john@example.com')).toBeInTheDocument();
    });

    test('displays reservation info section', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Reservation')).toBeInTheDocument();
        expect(screen.getByText('15/06/2026')).toBeInTheDocument();
        expect(screen.getByText('20:30')).toBeInTheDocument();
        expect(screen.getByText('Table abc123')).toBeInTheDocument();
        expect(screen.getByText('4 Guests')).toBeInTheDocument();
    });

    test('displays "No special requests" when notes empty', () => {
        renderModal(true, mockReservationNoNotes);

        expect(screen.getByText('No special requests')).toBeInTheDocument();
    });

    test('displays notes text when notes present', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Birthday celebration')).toBeInTheDocument();
    });

    test('displays status badge', () => {
        renderModal(true, mockReservation);

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('renders table floor plan button when reservation has tableId', () => {
        renderModal(true, mockReservation);

        const btn = screen.getByRole('button', {name: /view table on floor plan/i});
        expect(btn).toBeInTheDocument();
    });
});
