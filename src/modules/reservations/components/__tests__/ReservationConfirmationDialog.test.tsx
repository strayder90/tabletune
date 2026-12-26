import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import ReservationConfirmationDialog from '@modules/reservations/components/ReservationConfirmationDialog';

describe('ReservationConfirmationDialog', () => {
    test('shows errors and prevents actions while pending', () => {
        const cancel = vi.fn();
        const confirm = vi.fn();
        const props = {open: true, title: 'Check in Reservation', action: 'Check', pendingAction: 'Checking...',
            onCancel: cancel, onConfirm: confirm};
        const view = render(<ReservationConfirmationDialog {...props} pending={false} error='Unable to check in'>Guest</ReservationConfirmationDialog>);

        expect(screen.getByRole('alert')).toHaveTextContent('Unable to check in');
        fireEvent.click(screen.getByRole('button', {name: 'Check'}));
        expect(confirm).toHaveBeenCalledOnce();
        view.rerender(<ReservationConfirmationDialog {...props} pending>Guest</ReservationConfirmationDialog>);
        expect(screen.getByRole('button', {name: 'Checking...'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        view.rerender(<ReservationConfirmationDialog {...props} pending={false}>Guest</ReservationConfirmationDialog>);
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(cancel).toHaveBeenCalledOnce();
    });
});
