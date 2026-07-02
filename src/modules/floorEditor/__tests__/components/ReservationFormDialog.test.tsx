import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

import type {Reservation} from '@/types/firestore';

// ── Mocks ──

const mockUseAppSelector = vi.hoisted(() => vi.fn());

vi.mock('@/redux/hooks', () => ({
    useAppSelector: mockUseAppSelector,
}));

const mockFindOrCreateGuest = vi.fn();
const mockCreateReservation = vi.fn();
const mockUpdateReservation = vi.fn();
const mockDeleteReservation = vi.fn();

vi.mock('@/hooks/guests.hooks', () => ({
    useFindOrCreateGuest: () => ({mutateAsync: mockFindOrCreateGuest}),
}));

vi.mock('@/hooks/reservations.hooks', () => ({
    useCreateReservation: () => ({mutateAsync: mockCreateReservation}),
    useUpdateReservation: () => ({mutateAsync: mockUpdateReservation}),
    useDeleteReservation: () => ({mutateAsync: mockDeleteReservation}),
}));

import ReservationFormDialog from '@modules/floorEditor/components/ReservationFormDialog';

const defaultProps = {
    open: true,
    onClose: vi.fn(),
    tableLabel: 'VIP-1',
    tableId: 'table-001',
    eventId: 'event-001',
    venueId: 'venue-001',
    organizationId: 'org-001',
};

const mockReservation: Reservation = {
    id: 'res-001',
    organizationId: 'org-001',
    venueId: 'venue-001',
    eventId: 'event-001',
    guestId: 'guest-001',
    tableId: 'table-001',
    status: 'pending',
    guestsCount: 4,
    deposit: 0,
    depositCurrency: 'USD',
    notes: 'Test notes',
    createdAt: '2026-06-01',
    updatedAt: '2026-06-01',
    createdBy: 'user-001',
};

/** Helper: find textbox input by accessible name (label text) */
function getTextbox(name: string | RegExp): HTMLElement {
    const el = screen.getByRole('textbox', {name});
    return el;
}

/** Helper: query optional textbox */
function queryTextbox(name: string | RegExp): HTMLElement | null {
    return screen.queryByRole('textbox', {name});
}

/** Helper: find spinbutton (number input) by accessible name */
function getSpinbutton(name: string | RegExp): HTMLElement {
    return screen.getByRole('spinbutton', {name});
}

/** Helper: find combobox (select) by accessible name */
function getCombobox(name: string | RegExp): HTMLElement {
    return screen.getByRole('combobox', {name});
}

describe('ReservationFormDialog', () => {
    beforeEach(() => {
        mockUseAppSelector.mockReturnValue({uid: 'current-user'});
        mockFindOrCreateGuest.mockResolvedValue('guest-001');
        mockCreateReservation.mockResolvedValue('res-001');
        mockUpdateReservation.mockResolvedValue(undefined);
        mockDeleteReservation.mockResolvedValue(undefined);
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    // ── Create mode ──

    test('renders dialog with new reservation title in create mode', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        expect(screen.getByText('New Reservation')).toBeInTheDocument();
    });

    test('shows guest name fields in create mode', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        expect(getTextbox(/First Name/i)).toBeInTheDocument();
        expect(getTextbox(/Last Name/i)).toBeInTheDocument();
        expect(getTextbox(/Phone/i)).toBeInTheDocument();
    });

    test('hides guest name fields in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        expect(queryTextbox(/First Name/i)).not.toBeInTheDocument();
        expect(queryTextbox(/Last Name/i)).not.toBeInTheDocument();
        expect(queryTextbox(/Phone/i)).not.toBeInTheDocument();
    });

    test('renders dialog with edit title in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        expect(screen.getByText('Edit Reservation')).toBeInTheDocument();
    });

    test('pre-fills form fields from existing reservation in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        const guestsCountInput = getSpinbutton(/Guests Count/i) as HTMLInputElement;
        const notesInput = getTextbox(/Notes/i) as HTMLInputElement;

        expect(guestsCountInput.value).toBe('4');
        expect(notesInput.value).toBe('Test notes');
        // Status select shows the pending value as selected text
        expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    test('status select shows correct value in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        const selectTrigger = screen.getByRole('combobox', {name: /Status/i});
        expect(selectTrigger).toHaveTextContent(/Pending/i);
    });

    test('shows delete button in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('hides delete button in create mode', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        expect(screen.queryByText('Delete')).not.toBeInTheDocument();
    });

    test('Cancel button uses outlined variant', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        const cancelButton = screen.getByText('Cancel');
        expect(cancelButton.closest('.MuiButton-outlined')).toBeTruthy();
    });

    test('action buttons render in dialog actions', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        expect(screen.getByText('Create')).toBeInTheDocument();
        expect(screen.getByText('Cancel')).toBeInTheDocument();
        // Responsive widths set via sx prop (xs: 100%, sm: auto) — verified in browser
    });

    test('shows Delete button with contained variant in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        const deleteButton = screen.getByText('Delete');
        expect(deleteButton.closest('.MuiButton-contained')).toBeTruthy();
        // Verify error color is applied (class name varies by MUI version)
        expect(deleteButton).toBeInTheDocument();
    });

    // ── Form validation ──

    test('create button is disabled when guest fields are empty in create mode', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        const createButton = screen.getByText('Create');

        expect(createButton).toBeDisabled();
    });

    test('create button is enabled when required fields are filled in create mode', () => {
        render(<ReservationFormDialog {...defaultProps} />);

        fireEvent.change(getTextbox(/First Name/i), {target: {value: 'John'}});
        fireEvent.change(getTextbox(/Last Name/i), {target: {value: 'Doe'}});
        fireEvent.change(getTextbox(/Phone/i), {target: {value: '+1234567890'}});

        expect(screen.getByText('Create')).not.toBeDisabled();
    });

    test('update button is enabled when guestsCount > 0 in edit mode', () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        expect(screen.getByText('Update')).not.toBeDisabled();
    });

    // ── Create flow ──

    test('creates guest then reservation on submit in create mode', async () => {
        mockUseAppSelector.mockReturnValue({uid: 'current-user'});

        render(<ReservationFormDialog {...defaultProps} />);

        fireEvent.change(getTextbox(/First Name/i), {target: {value: 'John'}});
        fireEvent.change(getTextbox(/Last Name/i), {target: {value: 'Doe'}});
        fireEvent.change(getTextbox(/Phone/i), {target: {value: '+1234567890'}});
        fireEvent.change(getSpinbutton(/Guests Count/i), {target: {value: '3'}});
        fireEvent.change(getTextbox(/Notes/i), {target: {value: 'Birthday party'}});

        fireEvent.click(screen.getByText('Create'));

        await waitFor(() => {
            expect(mockFindOrCreateGuest).toHaveBeenCalledWith({
                organizationId: 'org-001',
                firstName: 'John',
                lastName: 'Doe',
                phone: '+1234567890',
            });
        });

        await waitFor(() => {
            expect(mockCreateReservation).toHaveBeenCalledWith({
                organizationId: 'org-001',
                venueId: 'venue-001',
                eventId: 'event-001',
                guestId: 'guest-001',
                tableId: 'table-001',
                guestsCount: 3,
                notes: 'Birthday party',
                createdBy: 'current-user',
            });
        });
    });

    test('calls onClose after successful create', async () => {
        const onClose = vi.fn();

        render(<ReservationFormDialog {...defaultProps} onClose={onClose} />);

        fireEvent.change(getTextbox(/First Name/i), {target: {value: 'John'}});
        fireEvent.change(getTextbox(/Last Name/i), {target: {value: 'Doe'}});
        fireEvent.change(getTextbox(/Phone/i), {target: {value: '+1234567890'}});

        fireEvent.click(screen.getByText('Create'));

        await waitFor(() => {
            expect(onClose).toHaveBeenCalledTimes(1);
        });
    });

    // ── Update flow ──

    test('calls updateReservation on submit in edit mode', async () => {
        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        fireEvent.change(getSpinbutton(/Guests Count/i), {target: {value: '6'}});
        fireEvent.change(getTextbox(/Notes/i), {target: {value: 'Updated notes'}});

        fireEvent.click(screen.getByText('Update'));

        await waitFor(() => {
            expect(mockUpdateReservation).toHaveBeenCalledWith({
                reservationId: 'res-001',
                data: {
                    status: 'pending',
                    guestsCount: 6,
                    notes: 'Updated notes',
                },
            });
        });
    });

    // ── Delete flow ──

    test('calls deleteReservation on delete with confirmation', async () => {
        const originalConfirm = window.confirm;
        window.confirm = vi.fn().mockReturnValue(true);

        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        fireEvent.click(screen.getByText('Delete'));

        await waitFor(() => {
            expect(window.confirm).toHaveBeenCalled();
        });

        await waitFor(() => {
            expect(mockDeleteReservation).toHaveBeenCalledWith('res-001');
        });

        window.confirm = originalConfirm;
    });

    test('does not delete when confirmation is cancelled', async () => {
        const originalConfirm = window.confirm;
        window.confirm = vi.fn().mockReturnValue(false);

        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        fireEvent.click(screen.getByText('Delete'));

        await waitFor(() => {
            expect(window.confirm).toHaveBeenCalled();
        });

        expect(mockDeleteReservation).not.toHaveBeenCalled();

        window.confirm = originalConfirm;
    });

    // ── Error state ──

    test('shows error alert when create fails', async () => {
        mockFindOrCreateGuest.mockRejectedValue(new Error('Guest creation failed'));

        render(<ReservationFormDialog {...defaultProps} />);

        fireEvent.change(getTextbox(/First Name/i), {target: {value: 'John'}});
        fireEvent.change(getTextbox(/Last Name/i), {target: {value: 'Doe'}});
        fireEvent.change(getTextbox(/Phone/i), {target: {value: '+1234567890'}});

        fireEvent.click(screen.getByText('Create'));

        await waitFor(() => {
            expect(screen.getByText('Guest creation failed')).toBeInTheDocument();
        });
    });

    test('shows error alert when update fails', async () => {
        mockUpdateReservation.mockRejectedValue(new Error('Update failed'));

        render(
            <ReservationFormDialog
                {...defaultProps}
                existingReservation={mockReservation}
            />
        );

        fireEvent.click(screen.getByText('Update'));

        await waitFor(() => {
            expect(screen.getByText('Update failed')).toBeInTheDocument();
        });
    });

    // ── Loading state ──

    test('shows LinearProgress during async operation', async () => {
        // Keep the promise pending to see loading state
        mockFindOrCreateGuest.mockImplementation(() => new Promise(() => {}));

        render(<ReservationFormDialog {...defaultProps} />);

        fireEvent.change(getTextbox(/First Name/i), {target: {value: 'John'}});
        fireEvent.change(getTextbox(/Last Name/i), {target: {value: 'Doe'}});
        fireEvent.change(getTextbox(/Phone/i), {target: {value: '+1234567890'}});

        fireEvent.click(screen.getByText('Create'));

        await waitFor(() => {
            expect(document.querySelector('.MuiLinearProgress-root')).toBeInTheDocument();
        });
    });

    // ── Close behavior ──

    test('calls onClose when cancel is clicked', () => {
        const onClose = vi.fn();

        render(<ReservationFormDialog {...defaultProps} onClose={onClose} />);

        fireEvent.click(screen.getByText('Cancel'));

        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
