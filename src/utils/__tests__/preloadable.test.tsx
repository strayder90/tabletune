import {Component, useState, type ReactNode} from 'react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, test, vi} from 'vitest';

import {preloadable} from '@utils/preloadable';

function Counter({label}: {label: string}) {
    const [count, setCount] = useState(0);

    return <button onClick={() => { setCount(count + 1); }}>{`${label} ${count}`}</button>;
}

const load = () => Promise.resolve({default: Counter});

class Boundary extends Component<{children: ReactNode}, {error?: Error}> {
    public state: {error?: Error} = {};

    public static getDerivedStateFromError = (error: Error) => ({error});

    public render() {
        return this.state.error ? `Crashed: ${this.state.error.message}` : this.props.children;
    }
}

describe('preloadable', () => {
    test('shows a loader first when its code was not fetched before', async () => {
        const Page = preloadable(load, 'Loading');

        render(<Page label='Pressed' />);

        expect(screen.getByText('Loading')).toBeInTheDocument();
        expect(await screen.findByRole('button', {name: 'Pressed 0'})).toBeInTheDocument();
    });

    test('appears without a loader once its code is there', async () => {
        const Page = preloadable(load, 'Loading');

        await Page.preload();
        render(<Page label='Pressed' />);

        expect(screen.getByRole('button', {name: 'Pressed 0'})).toBeInTheDocument();
    });

    test('keeps what somebody did on it when the early fetch ends later', async () => {
        const Page = preloadable(load, 'Loading');
        const {rerender} = render(<Page label='Pressed' />);

        fireEvent.click(await screen.findByRole('button', {name: 'Pressed 0'}));
        await Page.preload();
        rerender(<Page label='Pressed' />);

        expect(screen.getByRole('button', {name: 'Pressed 1'})).toBeInTheDocument();
    });

    test('one page after another that loads costs only its own time, not a fixed wait of React', async () => {
        const First = preloadable(load, 'Loading');
        const Second = preloadable(load, 'Loading');
        const {rerender} = render(<First label='First' />);

        await screen.findByText('First 0');
        const start = performance.now();

        rerender(<Second label='Second' />);
        await waitFor(() => expect(screen.getByText('Second 0')).toBeInTheDocument(), {interval: 5});
        // With `Suspense` this was never less than 300.
        expect(performance.now() - start).toBeLessThan(200);
    });

    test('hands a failed download to the error page, and tries again when it is opened again', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const Page = preloadable(vi.fn(load).mockRejectedValueOnce(new Error('No connection')), 'Loading');
        const {unmount} = render(<Boundary><Page label='Pressed' /></Boundary>);

        expect(await screen.findByText('Crashed: The code of this page did not arrive.')).toBeInTheDocument();
        unmount();
        render(<Boundary><Page label='Pressed' /></Boundary>);
        expect(await screen.findByText('Pressed 0')).toBeInTheDocument();
        vi.restoreAllMocks();
    });
});
