import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import DashboardEventsGrid from '@modules/dashboard/components/DashboardEventsGrid';
import type {DashboardEvent} from '@modules/dashboard/types';

const mockEvent = (overrides: Partial<DashboardEvent> & {id: string; name: string}): DashboardEvent => ({
    id: overrides.id,
    name: overrides.name,
    category: 'saturday',
    dateIso: '2026-06-06',
    startTime: '21:00',
    endTime: '03:00',
    reservations: 40,
    expectedGuests: 200,
    occupancyPercentage: 65,
    status: 'scheduled',
    vipTablesReserved: 8,
    walkInExpected: 45,
    ...overrides,
});

vi.mock('@modules/dashboard/components/UpcomingEventCard', () => ({
    // eslint-disable-next-line no-unused-vars
    default: ({event, onSelect}: {event: DashboardEvent; onSelect: (id: string) => void}) => (
        <div
            role='button'
            tabIndex={0}
            data-testid='event-card'
            onClick={() => onSelect(event.id)}
            onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') onSelect(event.id); }}
        >
            {event.name}
        </div>
    ),
}));

describe('DashboardEventsGrid', () => {
    test('renders skeleton cards when loading', () => {
        render(<DashboardEventsGrid events={[]} isLoading={true} onSelectEvent={vi.fn()}/>);

        const skeletons = document.querySelectorAll('.MuiSkeleton-root');
        expect(skeletons.length).toBeGreaterThan(0);

        expect(screen.queryByText('No events scheduled')).not.toBeInTheDocument();

        expect(screen.queryByTestId('event-card')).not.toBeInTheDocument();
    });

    test('renders empty state message when no events', () => {
        render(<DashboardEventsGrid events={[]} isLoading={false} onSelectEvent={vi.fn()}/>);

        expect(screen.getByText('No events scheduled')).toBeInTheDocument();
        expect(screen.getByText('Add a new event to begin reservations and floor operations.')).toBeInTheDocument();
    });

    test('renders event cards for each event', () => {
        const events = [
            mockEvent({id: '1', name: 'Event One'}),
            mockEvent({id: '2', name: 'Event Two'}),
        ];

        render(<DashboardEventsGrid events={events} isLoading={false} onSelectEvent={vi.fn()}/>);

        const cards = screen.getAllByTestId('event-card');
        expect(cards).toHaveLength(2);
        expect(screen.getByText('Event One')).toBeInTheDocument();
        expect(screen.getByText('Event Two')).toBeInTheDocument();
    });

    test('calls onSelectEvent when an event card is clicked', async () => {
        const onSelect = vi.fn();
        const events = [mockEvent({id: 'evt-1', name: 'Test Event'})];

        render(<DashboardEventsGrid events={events} isLoading={false} onSelectEvent={onSelect}/>);

        fireEvent.click(screen.getByText('Test Event'));

        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith('evt-1');
    });
});
