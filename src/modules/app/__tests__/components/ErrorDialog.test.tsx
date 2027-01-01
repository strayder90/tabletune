import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {ChangedMeanwhileError, FirestoreServiceError} from '@/services/errors';
import ErrorDialog from '@modules/app/components/ErrorDialog';
import {toAppError} from '@utils/errors/appError';
import {ThemeProvider} from '@utils/mui';

const error = toAppError(new FirestoreServiceError('not-found', 'No document at floorMaps/x1'), 'load-floor');
const show = (props: Partial<Parameters<typeof ErrorDialog>[0]> = {}) => render(<ThemeProvider><ErrorDialog error={error} {...props} /></ThemeProvider>);

describe('ErrorDialog', () => {
    test('is announced with its title and its explanation', () => {
        show();
        const dialog = screen.getByRole('alertdialog', {name: error.title});

        expect(dialog).toHaveAccessibleDescription(error.message);
        expect(dialog).not.toHaveTextContent('floorMaps/x1');
    });

    test('offers the way on, which has the focus', () => {
        const onClick = vi.fn();
        show({action: {label: 'Back to Floor Maps', onClick}});
        const button = screen.getByRole('button', {name: 'Back to Floor Maps'});

        expect(button).toHaveFocus();
        fireEvent.click(button);
        expect(onClick).toHaveBeenCalledOnce();
    });

    test('closes with Escape only where closing leads somewhere', () => {
        const onClose = vi.fn();
        const {rerender} = show({onClose});

        fireEvent.keyDown(screen.getByRole('alertdialog'), {key: 'Escape'});
        expect(onClose).toHaveBeenCalledOnce();

        rerender(<ThemeProvider><ErrorDialog error={error} action={{label: 'Go', onClick: vi.fn()}} /></ThemeProvider>);
        fireEvent.keyDown(screen.getByRole('alertdialog'), {key: 'Escape'});
        expect(screen.getByRole('alertdialog')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /close/i})).not.toBeInTheDocument();
    });

    test('shows nothing without an error', () => {
        show({error: null});
        expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    test('a question about what to do next is a warning, not an error', () => {
        const warning = toAppError(new ChangedMeanwhileError({}), 'change-reservation');

        expect(warning.severity).toBe('warning');
        show({error: warning});
        expect(screen.getByTestId('WarningAmberRoundedIcon')).toBeInTheDocument();
        expect(screen.queryByTestId('ErrorOutlineRoundedIcon')).not.toBeInTheDocument();
    });
});
