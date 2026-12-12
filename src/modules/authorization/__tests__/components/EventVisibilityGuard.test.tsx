import React from 'react';
import {render, screen} from '@testing-library/react';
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
        mockUseEvent.mockReturnValue({data: {id: 'event-1', status: 'confirmed'}, isLoading: false});

        renderGuard();

        expect(screen.getByText('Visible Event Content')).toBeInTheDocument();
    });

    test('redirects hidden draft events to the events list', () => {
        mockUseEvent.mockReturnValue({data: null, isLoading: false});

        renderGuard();

        expect(screen.getByText('Events List')).toBeInTheDocument();
    });

    test('shows loading while event visibility is resolving', () => {
        mockUseEvent.mockReturnValue({data: undefined, isLoading: true});

        renderGuard();

        expect(screen.getByLabelText('Loading')).toBeInTheDocument();
    });
});
