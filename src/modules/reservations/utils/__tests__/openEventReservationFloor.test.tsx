import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, test} from 'vitest';
import {MemoryRouter, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {openEventReservationFloor} from '../openEventReservationFloor';

function List() {
    const location = useLocation();
    const navigate = useNavigate();

    return <><output>{location.pathname}{location.search}{location.hash} {JSON.stringify(location.state)}</output>
        <button onClick={() => navigate('/operations/reservations/r1/details?eventId=e1', {state: {
            reservationListLocation: {pathname: location.pathname, search: location.search, hash: location.hash, state: location.state},
        }})}>Details</button></>;
}

function Details() {
    const location = useLocation();
    const navigate = useNavigate();

    return <button onClick={() => openEventReservationFloor(navigate, location, 'e1', 'f1', 't1')}>View table</button>;
}

function Floor() {
    const location = useLocation();
    const navigate = useNavigate();

    return <><output>{location.pathname}</output><button onClick={() => navigate(-1)}>Go back</button></>;
}

function Router({entries}: {entries: string[]}) {
    return <MemoryRouter initialEntries={entries}><Routes>
        <Route path='/operations/reservations' element={<List />} />
        <Route path='/operations/reservations/:id/details' element={<Details />} />
        <Route path='/operations/reservations/:eventId/floors/:floorId/tables/:tableId/edit' element={<Floor />} />
        <Route path='/dashboard' element={<div>Dashboard</div>} />
    </Routes></MemoryRouter>;
}

describe('event reservation floor history', () => {
    test('replaces details and returns to the original filtered list', () => {
        render(<Router entries={['/dashboard', '/operations/reservations?eventId=e1&status=waiting#list']} />);
        fireEvent.click(screen.getByText('Details'));
        fireEvent.click(screen.getByText('View table'));
        expect(screen.getByText('/operations/reservations/e1/floors/f1/tables/t1/edit')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Go back'));
        expect(screen.getByText('/operations/reservations?eventId=e1&status=waiting#list null')).toBeInTheDocument();
    });

    test('returns a directly opened detail route to the list with its query', () => {
        render(<Router entries={['/operations/reservations/r1/details?eventId=e1']} />);
        fireEvent.click(screen.getByText('View table'));
        fireEvent.click(screen.getByText('Go back'));
        expect(screen.getByText('/operations/reservations?eventId=e1 null')).toBeInTheDocument();
    });
});
