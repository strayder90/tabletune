import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import EventVisibilityGuard from '@modules/authorization/components/EventVisibilityGuard';

const mockUseEvent = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: mockUseEvent,
}));

function renderGuard(initialEntry = '/events/event-1') {
    return render(
        <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
                <Route element={<EventVisibilityGuard />}>
                    <Route path='/events/:eventId' element={<div>Visible Event Content</div>} />
                </Route>
                <Route path='/operations/events' element={<div>Events List</div>} />
            </Routes>
        </MemoryRouter>
    );
}

describe('EventVisibilityGuard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders event content while event is visible', () => {
        mockUseEvent.mockReturnValue({data: {id: 'event-1', status: 'confirmed'}, isSuccess: true});

        renderGuard();

        expect(screen.getByText('Visible Event Content')).toBeInTheDocument();
    });

    test('redirects hidden draft events to the events list', () => {
        mockUseEvent.mockReturnValue({data: null, isSuccess: true});

        renderGuard();

        expect(screen.getByText('Events List')).toBeInTheDocument();
    });

    test('shows loading while event visibility is resolving', () => {
        // A read that waits for the profile is not "loading" to TanStack Query, and not an answer either.
        mockUseEvent.mockReturnValue({data: undefined, isLoading: false, isSuccess: false, isError: false});

        renderGuard();

        expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    });

    test('stays on the event and offers a retry and a way back when the read failed', () => {
        const refetch = vi.fn();
        mockUseEvent.mockReturnValue({data: undefined, isError: true, refetch});

        renderGuard();
        fireEvent.click(screen.getByRole('button', {name: /retry|try again/i}));

        expect(refetch).toHaveBeenCalledOnce();
        expect(screen.queryByText('Events List')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: 'Back to Events'}));
        expect(screen.getByText('Events List')).toBeInTheDocument();
    });
});
