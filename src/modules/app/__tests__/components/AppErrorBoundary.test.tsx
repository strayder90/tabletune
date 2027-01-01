import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, useLocation, useNavigate} from 'react-router-dom';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

import AppErrorBoundary from '@modules/app/components/AppErrorBoundary';

function Page() {
    if (useLocation().pathname === '/broken') throw new Error('Boom');

    return <div>Working page</div>;
}

function Pages() {
    const {pathname} = useLocation();
    const navigate = useNavigate();

    return (
        <>
            <button type='button' onClick={() => navigate('/fine')}>Leave</button>
            <AppErrorBoundary resetKey={pathname}><Page /></AppErrorBoundary>
        </>
    );
}

beforeEach(() => {
    // React reports every caught crash there.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

test('a crashed page offers a reload, and another page opens normally', () => {
    render(<MemoryRouter initialEntries={['/broken']}><Pages /></MemoryRouter>);

    expect(screen.getByText('This page stopped working')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Reload'})).toBeInTheDocument();

    fireEvent.click(screen.getByText('Leave'));

    expect(screen.getByText('Working page')).toBeInTheDocument();
});

test('Reload loads the page again', () => {
    const reload = vi.fn();

    vi.stubGlobal('location', {...window.location, reload});
    render(<MemoryRouter initialEntries={['/broken']}><Pages /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', {name: 'Reload'}));
    vi.unstubAllGlobals();

    expect(reload).toHaveBeenCalledOnce();
});

test('a crash without an error object does not leave the screen blank either', () => {
    const Broken = (): null => { throw null; };

    render(<AppErrorBoundary resetKey='/'><Broken /></AppErrorBoundary>);
    expect(screen.getByText('This page stopped working')).toBeInTheDocument();
});
