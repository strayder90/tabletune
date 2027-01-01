import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {ChangedMeanwhileError, FirestoreServiceError} from '@/services/errors';
import ErrorState from '@modules/app/components/ErrorState';
import {toAppError} from '@utils/errors/appError';

const INDEX_LINK = 'The query requires an index. You can create it here: https://console.firebase.google.com/project/secret';

describe('ErrorState', () => {
    test('says what could not be loaded and offers to try again', () => {
        const onRetry = vi.fn();
        render(<ErrorState error={toAppError(new FirestoreServiceError('unavailable', 'x'), 'load-events')} onRetry={onRetry} />);

        expect(screen.getByText('Unable to load the events')).toBeInTheDocument();
        expect(screen.getByText(/can’t reach the server/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: 'Retry'}));
        expect(onRetry).toHaveBeenCalledOnce();
    });

    test('never shows the link of Firebase to a missing index, not even in the details', () => {
        render(<ErrorState error={toAppError(new FirestoreServiceError('missing-index', INDEX_LINK), 'load-events')} />);
        fireEvent.click(screen.getByRole('button', {name: 'Show details'}));

        expect(screen.getByText('TT-DB-004')).toBeInTheDocument();
        expect(document.body).not.toHaveTextContent(/console\.firebase|secret/);
    });

    test('a page can use its own words, and without an error there are no details', () => {
        render(<ErrorState title='This app is not available on a phone' description='Use a computer.' />);

        expect(screen.getByText('Use a computer.')).toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Show details'})).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: 'Retry'})).not.toBeInTheDocument();
    });

    test('leads elsewhere when trying again is no help', () => {
        const [main, back] = [vi.fn(), vi.fn()];
        render(<ErrorState primaryAction={{label: 'Go to dashboard', onClick: main}} secondaryAction={{label: 'Go Back', onClick: back}} />);

        fireEvent.click(screen.getByRole('button', {name: 'Go to dashboard'}));
        fireEvent.click(screen.getByRole('button', {name: 'Go Back'}));
        expect([main, back].map(({mock}) => mock.calls.length)).toEqual([1, 1]);
    });

    test('what a colleague changed is shown as a warning, not as a failure', () => {
        const colorOf = (error: unknown) => {
            const {container, unmount} = render(<ErrorState error={toAppError(error, 'change-reservation')} />);
            const color = getComputedStyle(container.querySelector('svg')!.parentElement!).color;

            unmount();

            return color;
        };

        expect(colorOf(new ChangedMeanwhileError({}))).not.toBe(colorOf(new FirestoreServiceError('unavailable', 'x')));
    });
});
