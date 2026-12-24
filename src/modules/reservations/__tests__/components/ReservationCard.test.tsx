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

        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('renders tag when present', () => {
        renderReservationCard();

        expect(screen.getByText('VIP')).toBeInTheDocument();
    });

    test('says None when the reservation has no tag', () => {
        renderReservationCard(mockReservationNoTag);

        expect(screen.getByText('None')).toBeInTheDocument();
        expect(screen.queryByText('VIP')).not.toBeInTheDocument();
    });

    test('shows the date and who reserved it', () => {
        renderReservationCard();

        expect(screen.getByText('15/06/2026')).toBeInTheDocument();
        expect(screen.getByText('Reserved by')).toBeInTheDocument();
        expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    test('calls onClick when clicked', () => {
        const onClick = vi.fn();
        renderReservationCard(mockReservation, onClick);

        fireEvent.click(screen.getByText('John Doe'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // ── RBAC: onEdit / onDelete are withheld by the page without the bits ──

    // The card menu holds nothing but Edit and Delete, so with neither callback
    // supplied the ⋮ button would open an empty menu — a dead affordance.
    test('given neither onEdit nor onDelete, when rendered, then the actions button is absent', () => {
        renderReservationCard();

        expect(screen.queryByLabelText('Actions for John Doe')).not.toBeInTheDocument();
    });

    function renderCardWithWrites(onEdit?: (id: string) => void, onDelete?: (id: string) => void) {
        return render(
            <ThemeProvider>
                <ReservationCard
                    reservation={mockReservation}
                    onClick={vi.fn()}
                    onEdit={onEdit}
                    onDelete={onDelete}
                />
            </ThemeProvider>
        );
    }

    test('using the menu does not open the reservation behind it', () => {
        const onClick = vi.fn();
        render(
            <ThemeProvider>
                <ReservationCard reservation={mockReservation} onClick={onClick} onEdit={vi.fn()} />
            </ThemeProvider>
        );

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));
        fireEvent.click(screen.getByText('Edit'));

        expect(onClick).not.toHaveBeenCalled();
    });

    test('given only onEdit, when the menu opens, then Edit is offered and Delete is not', () => {
        const onEdit = vi.fn();
        renderCardWithWrites(onEdit, undefined);

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));
        fireEvent.click(screen.getByText('Edit'));

        expect(onEdit).toHaveBeenCalledWith('res-001');
        expect(screen.queryByRole('menuitem', {name: 'Delete'})).not.toBeInTheDocument();
    });

    test('given only onDelete, when the menu opens, then Delete is offered and Edit is not', () => {
        const onDelete = vi.fn();
        renderCardWithWrites(undefined, onDelete);

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Delete'}));

        expect(onDelete).toHaveBeenCalledWith('res-001');
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });

    test('given both write callbacks, when the menu opens, then both actions are offered', () => {
        renderCardWithWrites(vi.fn(), vi.fn());

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByRole('menuitem', {name: 'Delete'})).toBeInTheDocument();
    });

    // The whole card is the READ tap target, so withholding the writes must not
    // cost the viewer their way into the details.
    test('given no write callbacks, when the card is clicked, then onClick still fires', () => {
        const onClick = vi.fn();

        render(
            <ThemeProvider>
                <ReservationCard reservation={mockReservation} onClick={onClick} />
            </ThemeProvider>
        );

        fireEvent.click(screen.getByText('John Doe'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
