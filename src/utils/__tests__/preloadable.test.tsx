import {Suspense, useState} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';

import {preloadable} from '@utils/preloadable';

function Counter({label}: {label: string}) {
    const [count, setCount] = useState(0);

    return <button onClick={() => { setCount(count + 1); }}>{`${label} ${count}`}</button>;
}

const load = () => Promise.resolve({default: Counter});

function show(Page: ReturnType<typeof preloadable<{label: string}>>) {
    return render(<Suspense fallback='Loading'><Page label='Pressed' /></Suspense>);
}

describe('preloadable', () => {
    test('shows a loader first when its code was not fetched before', async () => {
        show(preloadable(load));

        expect(screen.getByText('Loading')).toBeInTheDocument();
        expect(await screen.findByRole('button', {name: 'Pressed 0'})).toBeInTheDocument();
    });

    test('appears without a loader once its code is there', async () => {
        const Page = preloadable(load);

        await Page.preload();
        show(Page);

        expect(screen.getByRole('button', {name: 'Pressed 0'})).toBeInTheDocument();
    });

    test('keeps what somebody did on it when the early fetch ends later', async () => {
        const Page = preloadable(load);
        const {rerender} = show(Page);

        fireEvent.click(await screen.findByRole('button', {name: 'Pressed 0'}));
        await Page.preload();
        rerender(<Suspense fallback='Loading'><Page label='Pressed' /></Suspense>);

        expect(screen.getByRole('button', {name: 'Pressed 1'})).toBeInTheDocument();
    });
});
