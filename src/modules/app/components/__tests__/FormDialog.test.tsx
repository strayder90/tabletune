import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError, UNCONFIRMED_CODE} from '@/services/errors';
import EntityFormActions from '@modules/app/components/EntityFormActions';
import FormDialog from '@modules/app/components/FormDialog';
import {toShownError} from '@utils/errors/appError';
import type {Operation} from '@utils/errors/operations';
import {ThemeProvider} from '@utils/mui';

const [onSubmit, onErrorClose, onClose] = [vi.fn(), vi.fn(), vi.fn()];

function show(code: string, operation: Operation) {
    render(
        <ThemeProvider>
            <FormDialog open title='Create Event' error={toShownError(new FirestoreServiceError(code, 'x'), operation)} onErrorClose={onErrorClose}
                onClose={onClose} onSubmit={onSubmit}
                actions={<EntityFormActions editing={false} submitting={false} saveDisabled={false} onClose={onClose} />}>
                <input aria-label='Name' defaultValue='Jazz night' />
            </FormDialog>
        </ThemeProvider>
    );
}

const submit = () => fireEvent.submit(screen.getByRole('textbox', {name: 'Name'}));

describe('a form whose save did not work', () => {
    beforeEach(() => { vi.resetAllMocks(); });

    test('does not let anybody create a second one while the first may be there', () => {
        show(UNCONFIRMED_CODE, 'create-event');

        expect(screen.getByRole('button', {name: 'Create'})).toBeDisabled();
        // The Enter key must not get around the button either.
        submit();
        expect(onSubmit).not.toHaveBeenCalled();
        // Closing the message would unlock the button.
        expect(screen.queryByRole('button', {name: /close/i, hidden: false})?.closest('[role="alert"]') ?? null).toBeNull();
        expect(screen.getByRole('textbox', {name: 'Name'})).toHaveValue('Jazz night');
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));
        expect(onClose).toHaveBeenCalledOnce();
    });

    test.each<[string, string, Operation]>([['was refused', 'permission-denied', 'create-event'], ['changed something and got no answer', UNCONFIRMED_CODE, 'save-event']])('can be sent again when it %s', (_, code, operation) => {
        show(code, operation);

        expect(screen.getByRole('button', {name: 'Create'})).toBeEnabled();
        submit();
        expect(onSubmit).toHaveBeenCalledOnce();
    });
});
