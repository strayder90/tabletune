import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

import UpcomingEventCard from '@modules/dashboard/components/UpcomingEventCard';
import type {DashboardEvent} from '@modules/dashboard/types';

const mockEvent: DashboardEvent = {
    id: 'evt-test',
    name: 'Test Event',
    category: 'friday',
    dateIso: '2026-06-05',
    startTime: '22:00',
    endTime: '04:00',
    reservations: 25,
    expectedGuests: 150,
    occupancyPercentage: 72,
    status: 'live',
    vipTablesReserved: 5,
    walkInExpected: 30,
};

describe('UpcomingEventCard', () => {
    test('renders event name, date, and status chip', () => {
        const onSelect = vi.fn();
        render(<UpcomingEventCard event={mockEvent} onSelect={onSelect}/>);

        expect(screen.getByText('Test Event')).toBeInTheDocument();
        expect(screen.getByText('Live now')).toBeInTheDocument();
        expect(screen.getByText(/22:00 - 04:00/)).toBeInTheDocument();
    });

    test('click triggers onSelect with event id', () => {
        const onSelect = vi.fn();
        render(<UpcomingEventCard event={mockEvent} onSelect={onSelect}/>);

        fireEvent.click(screen.getByRole('button'));

        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onSelect).toHaveBeenCalledWith('evt-test');
    });
});
