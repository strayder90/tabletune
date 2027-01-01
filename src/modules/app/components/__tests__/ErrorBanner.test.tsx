import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import {FirestoreServiceError, UNCONFIRMED_CODE} from '@/services/errors';
import ErrorBanner from '@modules/app/components/ErrorBanner';
import {toAppError} from '@utils/errors/appError';

const fail = (code: string) => toAppError(new FirestoreServiceError(code, 'x'), 'create-reservation');

describe('ErrorBanner', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    test('a taken table goes away by itself after five seconds, counted anew for the next one', () => {
        const close = vi.fn();
        const {rerender} = render(<ErrorBanner error={fail('reservation/table-conflict')} onClose={close} />);

        act(() => vi.advanceTimersByTime(4000));
        rerender(<ErrorBanner error={fail('reservation/table-conflict')} onClose={close} />);
        act(() => vi.advanceTimersByTime(4999));
        expect(close).not.toHaveBeenCalled();
        act(() => vi.advanceTimersByTime(1));
        expect(close).toHaveBeenCalledTimes(1);
    });

    test.each([['a failure', fail('permission-denied')], ['a save without an answer', fail(UNCONFIRMED_CODE)], ['a sentence of the form', 'Unable to save.']])('%s stays until somebody answers', (_, error) => {
        const close = vi.fn();
        render(<ErrorBanner error={error} onClose={close} />);

        act(() => vi.advanceTimersByTime(60_000));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        expect(close).not.toHaveBeenCalled();
    });

    test('a banner that is gone closes nothing later', () => {
        const close = vi.fn();
        render(<ErrorBanner error={fail('reservation/table-conflict')} onClose={close} />).unmount();

        act(() => vi.advanceTimersByTime(5000));
        expect(close).not.toHaveBeenCalled();
    });

    test('details are there for what support has to solve, not for what people solve themselves', () => {
        const {rerender} = render(<ErrorBanner error={fail('internal')} />);
        expect(screen.getByRole('button', {name: 'Show details'})).toBeInTheDocument();

        rerender(<ErrorBanner error={fail('reservation/capacity')} />);
        expect(screen.queryByRole('button', {name: 'Show details'})).not.toBeInTheDocument();

        rerender(<ErrorBanner error={fail(UNCONFIRMED_CODE)} />);
        expect(screen.getByRole('button', {name: 'Show details'})).toBeInTheDocument();

        rerender(<ErrorBanner error='Enter a name.' />);
        expect(screen.queryByRole('button', {name: 'Show details'})).not.toBeInTheDocument();
    });

    test('its action cannot be pressed twice while it runs', () => {
        const onClick = vi.fn();
        const {rerender} = render(<ErrorBanner error={fail(UNCONFIRMED_CODE)} action={{label: 'Check reservation', onClick}} />);

        fireEvent.click(screen.getByRole('button', {name: 'Check reservation'}));
        rerender(<ErrorBanner error={fail(UNCONFIRMED_CODE)} action={{label: 'Checking...', busy: true, onClick}} />);
        expect(screen.getByRole('button', {name: 'Checking...'})).toBeDisabled();
        expect(onClick).toHaveBeenCalledOnce();
    });
});
