import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import AssignTableConfirmation from '@modules/reservations/components/AssignTableConfirmation';

describe('AssignTableConfirmation', () => {
    test('confirms or cancels the named table and prevents repeated actions while pending', async () => {
        const onConfirm = vi.fn();
        const onCancel = vi.fn();
        const props = {table: {id: 't', label: 'T1'}, guestName: 'Alex Smith', pending: false, onConfirm, onCancel};
        const view = render(<AssignTableConfirmation {...props} />);

        expect(screen.getByText('Assign Table')).toBeInTheDocument();
        expect(screen.getByText('Alex Smith')).toBeInTheDocument();
        expect(screen.getByText('T1')).toBeInTheDocument();
        expect(screen.getByRole('separator')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: 'Assign'})).toHaveClass('MuiButton-outlined', 'MuiButton-colorSuccess');
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        fireEvent.click(screen.getByRole('button', {name: 'Assign'}));
        expect(onCancel).toHaveBeenCalledOnce();
        expect(onConfirm).toHaveBeenCalledOnce();
        view.rerender(<AssignTableConfirmation {...props} pending />);
        expect(screen.getByRole('button', {name: 'Assigning...'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Cancel'})).toBeDisabled();
        expect(screen.getByRole('button', {name: 'Close'})).toBeDisabled();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        view.rerender(<AssignTableConfirmation {...props} table={null} />);
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
});
