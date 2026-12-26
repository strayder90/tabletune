import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {BrowserRouter, Link, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {describe, expect, test} from 'vitest';

import PageHeader from '../PageHeader';
import FloorPlanPageHeader from '@modules/floorEditor/components/FloorPlanPageHeader';
import {openReservationFloorFromDetails} from '@modules/reservations/utils/openEventReservationFloor';
import {RouteHistoryProvider, useCloseRouteDialog} from '../RouteHistoryProvider';

function Page({name, floor = false}: {name: string; floor?: boolean}) {
    const location = useLocation();
    const navigate = useNavigate();
    const close = useCloseRouteDialog('/operations/events');

    return <>
        {floor
            ? <FloorPlanPageHeader title={name} description='Floor' onBack={() => navigate('/fallback')} onRecenter={() => {}} onOpenMenu={() => {}} />
            : <PageHeader title={name} onBack={() => navigate('/fallback')} />}
        <output data-testid='location'>{JSON.stringify(location)}</output>
        <Link to='/operations/tables'>Tables</Link>
        <Link to='/operations/events?tab=upcoming#events' state={{selected: 'upcoming'}}>Events</Link>
        <Link to='/operations/events/add'>Add</Link>
        <Link to='/operations/events/e1/edit'>Edit</Link>
        <button onClick={close}>Cancel</button>
        <button onClick={() => navigate('/operations/events', {replace: true})}>Replace with events</button>
        <button onClick={() => navigate('/operations/events')}>Legacy close</button>
    </>;
}

function ReservationDetails() {
    const navigate = useNavigate();
    const location = useLocation();

    return <button onClick={() => openReservationFloorFromDetails(navigate, location, '/reservation-floor')}>View floor</button>;
}

function FloorDestination() {
    const navigate = useNavigate();

    return <FloorPlanPageHeader title='Reservation floor' description='Floor' onBack={() => navigate('/operations/reservations')}
        onRecenter={() => {}} onOpenMenu={() => {}} />;
}

function App() {
    return <BrowserRouter><RouteHistoryProvider><Routes>
        <Route path='/operations/tables' element={<Page name='Tables' />} />
        <Route path='/operations/events' element={<Page name='Events' />} />
        <Route path='/operations/events/add' element={<Page name='Add' />} />
        <Route path='/operations/events/:eventId/edit' element={<Page name='Edit' />} />
        <Route path='/floor' element={<Page name='Floor' floor />} />
        <Route path='/operations/reservations' element={<Page name='Reservations' />} />
        <Route path='/operations/reservations/:id/details' element={<ReservationDetails />} />
        <Route path='/reservation-floor' element={<FloorDestination />} />
        <Route path='/fallback' element={<div>Fallback</div>} />
    </Routes></RouteHistoryProvider></BrowserRouter>;
}

function start(path: string) {
    window.history.replaceState({idx: 0, key: 'initial', usr: {source: 'sidebar'}}, '', path);
    render(<App />);
}

async function expectPath(path: string) {
    await waitFor(() => expect(window.location.pathname).toBe(path));
}

describe('route dialog history', () => {
    test('returns from a cancelled form to the previous actual page via header back', async () => {
        start('/operations/tables?day=1#tables');
        fireEvent.click(screen.getByText('Events'));
        fireEvent.click(screen.getByText('Add'));
        fireEvent.click(screen.getByText('Cancel'));
        await expectPath('/operations/events');
        expect(window.location.search).toBe('?tab=upcoming');
        expect(window.location.hash).toBe('#events');
        expect(JSON.parse(screen.getByTestId('location').textContent ?? '{}').state).toEqual({selected: 'upcoming'});
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        await expectPath('/operations/tables');
        expect(window.location.search).toBe('?day=1');
        expect(window.location.hash).toBe('#tables');
    });

    test('closes nested dialogs to their original list and skips legacy orphan entries', async () => {
        start('/operations/tables');
        fireEvent.click(screen.getByText('Events'));
        fireEvent.click(screen.getByText('Add'));
        fireEvent.click(screen.getByText('Edit'));
        fireEvent.click(screen.getByText('Cancel'));
        await expectPath('/operations/events');
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        await expectPath('/operations/tables');
    });

    test('skips orphan dialogs and duplicate pages created by old close paths', async () => {
        start('/operations/tables');
        fireEvent.click(screen.getByText('Events'));
        fireEvent.click(screen.getByText('Add'));
        fireEvent.click(screen.getByText('Legacy close'));
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        await expectPath('/operations/tables');
    });

    test('does not jump across a different standalone page to an older parent', async () => {
        start('/operations/events');
        fireEvent.click(screen.getByText('Tables'));
        fireEvent.click(screen.getByText('Add'));
        fireEvent.click(screen.getByText('Cancel'));
        await expectPath('/operations/events');
        expect(window.history.state.idx).toBe(2);
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        await expectPath('/operations/tables');
    });

    test('uses a replacement fallback for direct dialog entry', async () => {
        start('/operations/events/add?direct=1');
        fireEvent.click(screen.getByText('Cancel'));
        await expectPath('/operations/events');
        expect(window.history.state.idx).toBe(0);
    });

    test('tracks replacements and forward navigation for floor headers', async () => {
        start('/operations/tables');
        fireEvent.click(screen.getByText('Events'));
        fireEvent.click(screen.getByText('Add'));
        fireEvent.click(screen.getByText('Replace with events'));
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        await expectPath('/operations/tables');
        act(() => window.history.forward());
        await expectPath('/operations/events');
        fireEvent.click(screen.getByText('Add'));
        fireEvent.click(screen.getByText('Cancel'));
        await expectPath('/operations/events');
        fireEvent.click(screen.getByRole('button', {name: 'Go back'}));
        await expectPath('/operations/tables');
    });

    test('returns from a directly opened reservation floor to its list after a batched replacement', async () => {
        start('/operations/reservations/r1/details?eventId=e1');
        fireEvent.click(screen.getByText('View floor'));
        await expectPath('/reservation-floor');
        fireEvent.click(screen.getByRole('button', {name: 'Back'}));
        await expectPath('/operations/reservations');
        expect(window.location.search).toBe('?eventId=e1');
    });

    test('preserves standalone floor navigation', async () => {
        start('/operations/tables');
        act(() => {
            window.history.pushState({idx: 1}, '', '/floor');
            window.dispatchEvent(new PopStateEvent('popstate', {state: window.history.state}));
        });
        await expectPath('/floor');
        fireEvent.click(screen.getByRole('button', {name: 'Back'}));
        await expectPath('/operations/tables');
    });
});
