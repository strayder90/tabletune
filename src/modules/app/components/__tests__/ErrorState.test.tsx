import {act, render, screen, fireEvent, waitFor} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import ErrorState from '@modules/app/components/ErrorState';

let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    consoleErrorSpy.mockRestore();
});

describe('ErrorState', () => {
    test('renders default title and description when no props provided', () => {
        render(<ErrorState />);
        expect(screen.getByText('Something Went Wrong')).toBeInTheDocument();
        expect(
            screen.getByText(
                /We couldn't load your data right now/,
            ),
        ).toBeInTheDocument();
    });

    test('renders custom title and description', () => {
        render(
            <ErrorState
                title='Custom Error'
                description='Custom description text'
            />,
        );
        expect(screen.getByText('Custom Error')).toBeInTheDocument();
        expect(screen.getByText('Custom description text')).toBeInTheDocument();
    });

    test('renders Retry button when onRetry provided and calls it on click', () => {
        const onRetry = vi.fn();
        render(<ErrorState onRetry={onRetry} />);
        const retryBtn = screen.getByRole('button', {name: /retry/i});
        expect(retryBtn).toBeInTheDocument();
        fireEvent.click(retryBtn);
        expect(onRetry).toHaveBeenCalledTimes(1);
    });

    test('does not render Retry button when onRetry is not provided', () => {
        render(<ErrorState />);
        expect(screen.queryByRole('button', {name: /retry/i})).not.toBeInTheDocument();
    });

    test('renders primaryAction button when provided and calls onClick', () => {
        const onClick = vi.fn();
        render(
            <ErrorState
                primaryAction={{label: 'Go Home', onClick}}
            />,
        );
        const btn = screen.getByRole('button', {name: /go home/i});
        expect(btn).toBeInTheDocument();
        fireEvent.click(btn);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('renders secondaryAction button when provided and calls onClick', () => {
        const onClick = vi.fn();
        render(
            <ErrorState
                secondaryAction={{label: 'Go Back', onClick}}
            />,
        );
        const btn = screen.getByRole('button', {name: /go back/i});
        expect(btn).toBeInTheDocument();
        fireEvent.click(btn);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('hides technical details by default', () => {
        render(<ErrorState error={new Error('test error')} />);
        // "Show Technical Details" button visible; "Hide..." not visible
        expect(
            screen.getByRole('button', {name: /show technical details/i}),
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', {name: /hide technical details/i}),
        ).not.toBeInTheDocument();
    });

    test('shows technical details after clicking "Show Technical Details" when error is provided', () => {
        const testErr = new Error('detailed error message');
        render(<ErrorState error={testErr} />);
        const showBtn = screen.getByRole('button', {name: /show technical details/i});
        fireEvent.click(showBtn);
        expect(screen.getByText('Hide Technical Details')).toBeInTheDocument();
        expect(screen.getByText('detailed error message')).toBeInTheDocument();
    });

    test('hides technical details section when no error provided', () => {
        render(<ErrorState />);
        expect(
            screen.queryByRole('button', {name: /show technical details/i}),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', {name: /hide technical details/i}),
        ).not.toBeInTheDocument();
    });

    test('logs error to console.error on mount', async () => {
        const testErr = new Error('logged error');
        render(<ErrorState error={testErr} />);
        await waitFor(() => {
            expect(consoleErrorSpy).toHaveBeenCalledWith('[ErrorState]', testErr);
        });
    });

    test('does not call console.error when no error provided', () => {
        render(<ErrorState />);
        expect(consoleErrorSpy).not.toHaveBeenCalled();
    });

    test('renders all action buttons when provided', () => {
        render(
            <ErrorState
                onRetry={() => {}}
                primaryAction={{label: 'Action', onClick: () => {}}}
                secondaryAction={{label: 'Back', onClick: () => {}}}
            />,
        );
        expect(screen.getByRole('button', {name: /retry/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /action/i})).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /back/i})).toBeInTheDocument();
    });

    test('accepts custom icon', () => {
        render(<ErrorState icon={<span data-testid='custom-icon'>X</span>} />);
        expect(screen.getByTestId('custom-icon')).toBeInTheDocument();
    });

    test('shows Copy Error button in technical details when error is present', () => {
        render(<ErrorState error={new Error('something broke')} />);
        fireEvent.click(screen.getByRole('button', {name: /show technical details/i}));
        expect(screen.getByRole('button', {name: /copy error/i})).toBeInTheDocument();
    });

    test('does not show Copy Error button when no error', () => {
        render(<ErrorState />);
        expect(screen.queryByRole('button', {name: /copy error/i})).not.toBeInTheDocument();
    });

    test('shows index-specific description for Firebase index errors', () => {
        const indexErr = new Error(
            'The query requires an index. You can create it here: https://console.firebase.google.com/...'
        );
        render(<ErrorState error={indexErr} />);
        expect(
            screen.getByText(/database index needs to be created/i)
        ).toBeInTheDocument();
    });

    test('shows default description for non-index errors', () => {
        render(<ErrorState error={new Error('some other error')} />);
        expect(
            screen.getByText(/couldn't load your data right now/i)
        ).toBeInTheDocument();
    });

    test.each([['an error', new Error('index missing'), 'index missing'], ['a plain text', 'offline', 'offline']])('copies the details of %s for support and says so', (_, error, text) => {
        const writeText = vi.fn().mockResolvedValue(undefined);

        vi.useFakeTimers();
        vi.stubGlobal('navigator', {...window.navigator, clipboard: {writeText}});

        try {
            render(<ErrorState error={error} />);
            fireEvent.click(screen.getByRole('button', {name: /show technical details/i}));
            fireEvent.click(screen.getByRole('button', {name: /copy error/i}));
            expect(writeText).toHaveBeenCalledWith(text);
            expect(screen.getByRole('button', {name: 'Copied'})).toBeInTheDocument();
            act(() => { vi.advanceTimersByTime(2000); });
            expect(screen.getByRole('button', {name: /copy error/i})).toBeInTheDocument();
        } finally {
            vi.unstubAllGlobals();
            vi.useRealTimers();
        }
    });
});
