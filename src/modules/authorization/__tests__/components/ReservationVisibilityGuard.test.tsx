import React from 'react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import ReservationVisibilityGuard from '@modules/authorization/components/ReservationVisibilityGuard';
import {reservationKeys} from '@/hooks/queryKeys';
import type {Reservation} from '@/types/firestore';

const mockUseReservation = vi.hoisted(() => vi.fn());
const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseEventVisibilityRole = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/reservations.hooks', () => ({
    useReservation: mockUseReservation,
}));

vi.mock('@/hooks/events.hooks', () => ({
    useEvent: mockUseEvent,
}));

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibilityRole: mockUseEventVisibilityRole,
}));

const pendingReservation = {
    data: undefined,
    isPending: true,
    isSuccess: false,
    isError: false,
};

const pendingEvent = {
    data: undefined,
    isPending: true,
    isSuccess: false,
    isError: false,
};

function createTestQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: 0}},
    });
}

function guardTree(initialEntry: string, queryClient: QueryClient): React.ReactElement {
    return (
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[initialEntry]}>
                <Routes>
                    <Route element={<ReservationVisibilityGuard />}>
                        <Route path='/reservations' element={<div>Reservations Child Content</div>} />
                        <Route path='/reservations/:reservationId' element={<div>Visible Reservation Content</div>} />
                    </Route>
                    <Route path='/operations/reservations' element={<div>Reservations List</div>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
}

function renderGuard(initialEntry = '/reservations/reservation-1', queryClient = createTestQueryClient()) {
    const view = render(guardTree(initialEntry, queryClient));

    return {
        queryClient,
        view,
        rerender: () => view.rerender(guardTree(initialEntry, queryClient)),
    };
}

const rawReservation: Reservation = {
    id: 'reservation-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    eventId: 'event-1',
    guestId: 'guest-1',
    tableId: null,
    status: 'confirmed',
    guestsCount: 2,
    deposit: 0,
    depositCurrency: 'USD',
    notes: '',
    date: '2026-12-13',
    time: '20:00',
    tag: null,
    reservedBy: 'user-1',
    createdAt: '2026-12-13T00:00:00.000Z',
    updatedAt: '2026-12-13T00:00:00.000Z',
    createdBy: 'user-1',
};

describe('ReservationVisibilityGuard', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseEventVisibilityRole.mockReturnValue({role: 'manager', isResolved: true});
        mockUseReservation.mockReturnValue(pendingReservation);
        mockUseEvent.mockReturnValue(pendingEvent);
    });

    test('renders the outlet while the reservation visibility resolves (no blocking spinner)', () => {
        renderGuard();

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
        expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    });

    test('renders reservation content when the linked event is visible', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: 'event-1'},
            isSuccess: true,
            isError: false,
        });
        mockUseEvent.mockReturnValue({data: {id: 'event-1', status: 'confirmed'}, isSuccess: true, isError: false});

        renderGuard();

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
    });

    test('redirects when the reservation links to a hidden draft event', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: 'event-1'},
            isSuccess: true,
            isError: false,
        });
        mockUseEvent.mockReturnValue({data: null, isSuccess: true, isError: false});

        renderGuard();

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
    });

    test('renders the child route when there is no reservationId (list/search route)', () => {
        renderGuard('/reservations');

        expect(screen.getByText('Reservations Child Content')).toBeInTheDocument();
        expect(screen.queryByText('Reservations List')).not.toBeInTheDocument();
    });

    test('renders the child route when the reservation has no linked eventId', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: ''},
            isSuccess: true,
            isError: false,
        });

        renderGuard();

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
    });

    test('renders the child route while the role/profile is unresolved (no redirect)', () => {
        mockUseEventVisibilityRole.mockReturnValue({role: null, isResolved: false});
        mockUseReservation.mockReturnValue({data: null, isSuccess: true, isError: false});

        renderGuard();

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
        expect(screen.queryByText('Reservations List')).not.toBeInTheDocument();
    });

    test('does not redirect during the hidden-role projection window while the event resolves', () => {
        mockUseEventVisibilityRole.mockReturnValue({role: 'hostess', isResolved: true});
        mockUseReservation.mockReturnValue({data: null, isSuccess: true, isError: false});
        mockUseEvent.mockReturnValue(pendingEvent);

        const queryClient = createTestQueryClient();
        queryClient.setQueryData(reservationKeys.detail('reservation-1'), rawReservation);

        renderGuard('/reservations/reservation-1', queryClient);

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
        expect(screen.queryByText('Reservations List')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('Loading')).not.toBeInTheDocument();
    });

    test('redirects once the projected reservation is settled hidden by a null event', () => {
        mockUseEventVisibilityRole.mockReturnValue({role: 'hostess', isResolved: true});
        mockUseReservation.mockReturnValue({data: null, isSuccess: true, isError: false});
        mockUseEvent.mockReturnValue({data: null, isSuccess: true, isError: false});

        const queryClient = createTestQueryClient();
        queryClient.setQueryData(reservationKeys.detail('reservation-1'), rawReservation);

        renderGuard('/reservations/reservation-1', queryClient);

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
    });

    test('redirects projected data to the list once the linked event settles hidden', () => {
        mockUseEventVisibilityRole.mockReturnValue({role: 'hostess', isResolved: true});
        mockUseReservation.mockReturnValue({data: null, isSuccess: true, isError: false});
        mockUseEvent.mockReturnValue(pendingEvent);

        const queryClient = createTestQueryClient();
        queryClient.setQueryData(reservationKeys.detail('reservation-1'), rawReservation);

        const {rerender} = renderGuard('/reservations/reservation-1', queryClient);

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();

        mockUseEvent.mockReturnValue({data: null, isSuccess: true, isError: false});
        rerender();

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
    });

    test('renders the child route when the linked event resolves visible over a masked reservation', () => {
        mockUseEventVisibilityRole.mockReturnValue({role: 'hostess', isResolved: true});
        mockUseReservation.mockReturnValue({data: null, isSuccess: true, isError: false});
        mockUseEvent.mockReturnValue({data: {id: 'event-1', status: 'confirmed'}, isSuccess: true, isError: false});

        const queryClient = createTestQueryClient();
        queryClient.setQueryData(reservationKeys.detail('reservation-1'), rawReservation);

        renderGuard('/reservations/reservation-1', queryClient);

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
    });

    test('redirects a settled missing reservation with no linked event', () => {
        mockUseReservation.mockReturnValue({data: null, isSuccess: true, isError: false});
        mockUseEvent.mockReturnValue(pendingEvent);

        renderGuard();

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
    });

    test('redirects a settled reservation read error with no cached event', () => {
        mockUseReservation.mockReturnValue({data: undefined, isSuccess: false, isError: true});
        mockUseEvent.mockReturnValue(pendingEvent);

        renderGuard();

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
    });

    test('renders the child route while a linked event query is not settled', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: 'event-1'},
            isSuccess: true,
            isError: false,
        });
        mockUseEvent.mockReturnValue(pendingEvent);

        renderGuard();

        expect(screen.getByText('Visible Reservation Content')).toBeInTheDocument();
        expect(screen.queryByText('Reservations List')).not.toBeInTheDocument();
    });

    test('redirects when the linked event read settles with an error (fail closed)', () => {
        mockUseReservation.mockReturnValue({
            data: {id: 'reservation-1', eventId: 'event-1'},
            isSuccess: true,
            isError: false,
        });
        mockUseEvent.mockReturnValue({data: undefined, isSuccess: false, isError: true});

        renderGuard();

        expect(screen.getByText('Reservations List')).toBeInTheDocument();
        expect(screen.queryByText('Visible Reservation Content')).not.toBeInTheDocument();
    });
});
