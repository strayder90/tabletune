import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {BrowserRouter, Link, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {describe, expect, test, vi} from 'vitest';

import {RouteHistoryProvider} from '@modules/app/components/RouteHistoryProvider';
import PageHeader from '@modules/app/components/PageHeader';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';

function LocationProbe() {
    const location = useLocation();

    return <output data-testid='location'>{JSON.stringify(location)}</output>;
}

function Destination({floor}: {floor: boolean}) {
    const navigate = useNavigate();
    const fallback = () => navigate('/fallback', {replace: true});

    return <>
        {floor ? <FloorPlanPageHeader title='Floor' description='Floor details' onBack={fallback} onRecenter={vi.fn()} onOpenMenu={vi.fn()} />
            : <PageHeader title='Destination' onBack={fallback} />}
        <LocationProbe />
    </>;
}

function TestApp({floor}: {floor: boolean}) {
    return <BrowserRouter><RouteHistoryProvider><Routes>
        <Route path='/origin' element={<><Link to='/destination?mode=restaurant' state={{from: 'schedule'}}>Open destination</Link><LocationProbe /></>} />
        <Route path='/destination' element={<Destination floor={floor} />} />
        <Route path='/fallback' element={<div>Fallback page</div>} />
    </Routes></RouteHistoryProvider></BrowserRouter>;
}

describe('header back navigation', () => {
    test.each([false, true])('returns to the previous URL and state for floor=%s', async (floor) => {
        window.history.replaceState({idx: 0, usr: {selected: 'waiting'}, key: 'origin'}, '', '/origin?workDate=2026-06-10#list');
        render(<TestApp floor={floor} />);
        fireEvent.click(screen.getByRole('link', {name: 'Open destination'}));
        expect(screen.getByTestId('location')).toHaveTextContent('/destination');
        fireEvent.click(screen.getByRole('button', {name: floor ? 'Back' : 'Go back'}));
        await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/origin'));
        const location = JSON.parse(screen.getByTestId('location').textContent ?? '{}');
        expect(location.search).toBe('?workDate=2026-06-10');
        expect(location.hash).toBe('#list');
        expect(location.state).toEqual({selected: 'waiting'});
    });

    test.each([false, true])('uses the safe fallback for a direct entry with floor=%s', (floor) => {
        window.history.replaceState({idx: 0}, '', '/destination?direct=1');
        render(<TestApp floor={floor} />);
        fireEvent.click(screen.getByRole('button', {name: floor ? 'Back' : 'Go back'}));
        expect(screen.getByText('Fallback page')).toBeInTheDocument();
    });

    describe('where the visited pages are not recorded', () => {
        const Plain = () => <BrowserRouter><Routes>
            <Route path='/origin' element={<><Link to='/destination'>Open destination</Link><LocationProbe /></>} />
            <Route path='/destination' element={<Destination floor={false} />} />
            <Route path='/fallback' element={<div>Fallback page</div>} />
        </Routes></BrowserRouter>;

        test('goes one step back in the history of the app', async () => {
            window.history.replaceState({idx: 0}, '', '/origin');
            render(<Plain />);
            fireEvent.click(screen.getByRole('link', {name: 'Open destination'}));
            fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
            await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/origin'));
        });

        test('never leaves the app after a direct entry', () => {
            window.history.replaceState({idx: 0}, '', '/destination');
            render(<Plain />);
            fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
            expect(screen.getByText('Fallback page')).toBeInTheDocument();
        });
    });
});
