import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {expect, test, vi} from 'vitest';

import DeleteReservationDialog from '@modules/reservations/components/DeleteReservationDialog';
import {createWrapper} from '@/hooks/__tests__/testUtils';

const mocks = vi.hoisted(() => ({deleteReservation: vi.fn()}));
vi.mock('@/services/reservations', () => ({deleteReservation: mocks.deleteReservation}));

test('a failed delete keeps the dialog open with the reason and can be retried', async () => {
    const onDeleted = vi.fn();
    mocks.deleteReservation.mockRejectedValueOnce(new Error('No connection')).mockResolvedValueOnce(undefined);
    render(<DeleteReservationDialog reservationId='r1' onClose={vi.fn()} onDeleted={onDeleted} />, {wrapper: createWrapper()});

    fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
    expect(await screen.findByText('No connection')).toBeInTheDocument();
    expect(onDeleted).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', {name: 'Delete'}));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce());
    expect(mocks.deleteReservation).toHaveBeenLastCalledWith('r1');
});
