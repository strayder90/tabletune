import {act, render, screen} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import ErrorBanner, {TABLE_CONFLICT_MESSAGE} from '@modules/app/components/ErrorBanner';

describe('ErrorBanner', () => {
    test('dismisses conflicts after five seconds and restarts the timer for a repeat', () => {
        vi.useFakeTimers();
        const close = vi.fn();

        try {
            const {rerender, unmount} = render(<ErrorBanner message={TABLE_CONFLICT_MESSAGE} onClose={close} resetKey={1} />);

            act(() => vi.advanceTimersByTime(4000));
            rerender(<ErrorBanner message={TABLE_CONFLICT_MESSAGE} onClose={close} resetKey={2} />);
            act(() => vi.advanceTimersByTime(4999));
            expect(close).not.toHaveBeenCalled();
            act(() => vi.advanceTimersByTime(1));
            expect(close).toHaveBeenCalledTimes(1);
            unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    test('keeps other errors visible and cancels pending dismissal on unmount', () => {
        vi.useFakeTimers();
        const close = vi.fn();

        try {
            const {rerender, unmount} = render(<ErrorBanner message='Unable to save.' onClose={close} />);

            act(() => vi.advanceTimersByTime(10_000));
            expect(screen.getByRole('alert')).toHaveTextContent('Unable to save.');
            expect(close).not.toHaveBeenCalled();
            rerender(<ErrorBanner message={TABLE_CONFLICT_MESSAGE} onClose={close} />);
            unmount();
            act(() => vi.advanceTimersByTime(5000));
            expect(close).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });
});
