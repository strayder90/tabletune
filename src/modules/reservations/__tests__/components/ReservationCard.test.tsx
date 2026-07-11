import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import ReservationCard from '@modules/reservations/components/ReservationCard';
import type {ReservationDisplayData} from '@modules/reservations/types';

const mockReservation: ReservationDisplayData = {
    id: 'res-001',
    eventId: 'event-1',
    time: '20:30',
    guestName: 'John Doe',
    guestPhone: '+447700900000',
    guestEmail: 'john@example.com',
    guestTags: ['VIP'],
    tableLabel: 'Table abc123',
    tag: 'VIP',
    creatorName: 'Alice',
    partySize: 4,
    status: 'confirmed',
    notes: '',
    createdAt: '2026-06-15T20:30:00.000Z',
    guestsCount: 4,
    date: '15/06/2026',
    reservationNumber: 'res-001',
};

const mockReservationNoTag: ReservationDisplayData = {
    ...mockReservation,
    tag: null,
};

function renderReservationCard(
    reservation?: ReservationDisplayData,
    onClick?: () => void
) {
    return render(
        <ThemeProvider>
            <ReservationCard
                reservation={reservation ?? mockReservation}
                onClick={onClick ?? vi.fn()}
            />
        </ThemeProvider>,
    );
}

describe('ReservationCard', () => {
    test('renders guest name', () => {
        renderReservationCard();

        expect(screen.getByText('John Doe')).toBeInTheDocument();
    });

    test('renders time', () => {
        renderReservationCard();

        expect(screen.getByText('20:30')).toBeInTheDocument();
    });

    test('renders party size', () => {
        renderReservationCard();

        expect(screen.getByText(/4 Guests/)).toBeInTheDocument();
    });

    test('renders singular "Guest" when party size is 1', () => {
        const singleGuest: ReservationDisplayData = {
            ...mockReservation,
            partySize: 1,
            guestsCount: 1,
        };
        render(
            <ThemeProvider>
                <ReservationCard reservation={singleGuest} onClick={vi.fn()} />
            </ThemeProvider>,
        );

        expect(screen.getByText(/1 Guest/)).toBeInTheDocument();
    });

    test('renders status badge with correct status', () => {
        renderReservationCard();

        expect(screen.getByText('Confirmed')).toBeInTheDocument();
    });

    test('renders tag when present', () => {
        renderReservationCard();

        expect(screen.getByText('VIP')).toBeInTheDocument();
    });

    test('does not render tag section when tag is null', () => {
        renderReservationCard(mockReservationNoTag);

        expect(screen.queryByText('VIP')).not.toBeInTheDocument();
    });

    test('calls onClick when clicked', () => {
        const onClick = vi.fn();
        renderReservationCard(mockReservation, onClick);

        fireEvent.click(screen.getByText('John Doe'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
