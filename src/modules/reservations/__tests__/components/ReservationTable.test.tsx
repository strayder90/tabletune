import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import ReservationTable from '@modules/reservations/components/ReservationTable';
import type {ReservationDisplayData} from '@modules/reservations/types';
import type {ReservationStatus} from '@/types/firestore';
import {formatDateTime} from '@utils/date-utils';

function createMockReservation(overrides: Partial<ReservationDisplayData> = {}): ReservationDisplayData {
    return {
        id: 'res-1',
        eventId: 'event-1',
        time: '20:00',
        guestName: 'John Doe',
        guestPhone: '+1234567890',
        guestEmail: 'john@example.com',
        guestTags: [],
        tableLabel: 'T1',
        tag: null,
        creatorName: 'Admin',
        partySize: 4,
        status: 'pending',
        notes: '',
        createdAt: '2026-01-15T09:30:00Z',
        guestsCount: 4,
        date: '2026-01-15',
        reservationNumber: 'R-001',
        ...overrides,
    };
}

const defaultProps = {
    reservations: [] as ReservationDisplayData[],
    onSelect: vi.fn(),
};

function renderComponent(props: Partial<React.ComponentProps<typeof ReservationTable>> = {}) {
    return render(<ReservationTable {...defaultProps} {...props} />);
}

describe('ReservationTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders all header columns', () => {
        renderComponent({onEdit: vi.fn()});

        expect(screen.getByText('Name')).toBeInTheDocument();
        expect(screen.getByText('Time')).toBeInTheDocument();
        expect(screen.getByText('People')).toBeInTheDocument();
        expect(screen.getByText('Created At')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Actions')).toBeInTheDocument();
    });

    test('renders empty table body when no reservations', () => {
        const {container} = renderComponent({reservations: []});

        const bodyRows = container.querySelectorAll('tbody tr');
        expect(bodyRows).toHaveLength(0);
    });

    test('renders reservation row with guest data', () => {
        renderComponent({reservations: [createMockReservation()]});

        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('20:00')).toBeInTheDocument();
        expect(screen.getByText(4)).toBeInTheDocument();
        expect(screen.getByText('Admin')).toBeInTheDocument();
    });

    test('renders formatted created-at timestamp via shared formatter', () => {
        renderComponent({reservations: [createMockReservation()]});

        // Compute expected via shared formatter (timezone-safe self-computed expectation)
        expect(screen.getByText(formatDateTime('2026-01-15T09:30:00Z'))).toBeInTheDocument();
    });

    test('shows the day of the reservation and leaves the table to the details', () => {
        renderComponent({reservations: [createMockReservation({date: 'Jan 20, 2026'})]});

        expect(screen.getByRole('columnheader', {name: 'Date'})).toBeInTheDocument();
        expect(screen.getByText('Jan 20, 2026')).toBeInTheDocument();
        expect(screen.queryByRole('columnheader', {name: 'Table'})).not.toBeInTheDocument();
    });

    test('renders dash for time when time is dash placeholder', () => {
        renderComponent({
            reservations: [createMockReservation({time: '—'})],
        });

        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('renders check mark for notes and dash without it', () => {
        renderComponent({
            reservations: [
                createMockReservation({id: 'res-1', guestName: 'With Notes', notes: 'Window seat'}),
                createMockReservation({id: 'res-2', guestName: 'Without Notes', notes: ''}),
            ],
        });

        expect(screen.getByText('✓')).toBeInTheDocument();
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('renders dash for creator name when missing', () => {
        renderComponent({
            reservations: [createMockReservation({creatorName: ''})],
        });

        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('falls back to default tag styling for unknown tag', () => {
        renderComponent({
            reservations: [createMockReservation({tag: 'MysteryTag' as never})],
        });

        // Unknown tags still render a chip with the raw value
        expect(screen.getByText('MysteryTag')).toBeInTheDocument();
    });

    test('renders known tag chip', () => {
        renderComponent({
            reservations: [createMockReservation({tag: 'VIP'})],
        });

        expect(screen.getByText('VIP')).toBeInTheDocument();
    });

    test('renders pending status label for unknown status', () => {
        renderComponent({
            reservations: [createMockReservation({status: 'unknown-status' as string as ReservationStatus})],
        });

        // Falls back to pending style label
        expect(screen.getAllByText('Pending').length).toBeGreaterThanOrEqual(1);
    });

    test('renders checked-in status label', () => {
        renderComponent({
            reservations: [createMockReservation({status: 'checked_in'})],
        });

        expect(screen.getByText('Checked')).toBeInTheDocument();
    });

    test('calls onSelect when row is clicked', () => {
        const onSelect = vi.fn();
        renderComponent({reservations: [createMockReservation()], onSelect});

        fireEvent.click(screen.getByText('John Doe'));

        expect(onSelect).toHaveBeenCalledWith('res-1');
    });

    test('opens action menu with edit item when onEdit provided', () => {
        const onEdit = vi.fn();
        renderComponent({
            reservations: [createMockReservation()],
            onEdit,
        });

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));

        expect(screen.getByText('Edit')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Edit'));
        expect(onEdit).toHaveBeenCalledWith('res-1');
    });

    test('opens action menu with delete item when onDelete provided', () => {
        const onDelete = vi.fn();
        renderComponent({
            reservations: [createMockReservation()],
            onDelete,
        });

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));

        expect(screen.getByText('Delete')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Delete'));
        expect(onDelete).toHaveBeenCalledWith('res-1');
    });

    test('hides edit menu item when onEdit not provided', () => {
        renderComponent({
            reservations: [createMockReservation()],
            onDelete: vi.fn(),
        });

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));

        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('closes menu after action is applied', () => {
        renderComponent({
            reservations: [createMockReservation()],
            onEdit: vi.fn(),
        });

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));
        fireEvent.click(screen.getByText('Edit'));

        // Menu closes after the action fires
        expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    });

    test('does not trigger row select when actions cell is clicked', () => {
        const onSelect = vi.fn();
        renderComponent({
            reservations: [createMockReservation()],
            onSelect,
            // The actions cell only exists for a write-capable viewer
            onEdit: vi.fn(),
            onDelete: vi.fn(),
        });

        fireEvent.click(screen.getByLabelText('Actions for John Doe'));

        expect(onSelect).not.toHaveBeenCalled();
    });

    // The row menu holds nothing but Edit and Delete, so with neither callback
    // supplied the cell would open an empty menu — a dead affordance.
    test('given neither onEdit nor onDelete, when rendered, then the actions cell is absent', () => {
        renderComponent({reservations: [createMockReservation()], onEdit: undefined, onDelete: undefined});

        expect(screen.queryByLabelText('Actions for John Doe')).not.toBeInTheDocument();
    });

    test('given only onEdit, when rendered, then the actions cell is present', () => {
        renderComponent({reservations: [createMockReservation()], onEdit: vi.fn(), onDelete: undefined});

        expect(screen.getByLabelText('Actions for John Doe')).toBeInTheDocument();
    });

    test('given only onDelete, when rendered, then the actions cell is present', () => {
        renderComponent({reservations: [createMockReservation()], onEdit: undefined, onDelete: vi.fn()});

        expect(screen.getByLabelText('Actions for John Doe')).toBeInTheDocument();
    });
});
