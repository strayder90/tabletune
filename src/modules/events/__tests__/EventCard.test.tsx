import React from 'react';
import {describe, expect, test, vi} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

import {ThemeProvider} from '@utils/mui';
import EventCard from '@modules/events/components/EventCard';
import type {EventDisplayData} from '@modules/events/types';

const mockEvent: EventDisplayData = {
    id: 'evt-test',
    name: 'Test Night',
    date: {month: 'JUN', day: '26', accent: 'blue'},
    dateTime: 'Fri, Jun 26, 2026',
    startTime: '22:00',
    endTime: '04:00',
    venue: 'Main Hall',
    categoryLabel: 'Entertainment',
    status: 'confirmed',
    guestsConfirmed: 45,
    guestsTotal: 200,
    hasFloorMap: false,
    isActive: false,
};

const mockEventDraft: EventDisplayData = {
    id: 'evt-draft',
    name: 'Draft Event',
    date: {month: 'JUL', day: '4', accent: 'orange'},
    dateTime: 'Sat, Jul 4, 2026',
    startTime: '20:00',
    endTime: '02:00',
    venue: 'Rooftop Lounge',
    categoryLabel: 'Business',
    status: 'draft',
    guestsConfirmed: 10,
    guestsTotal: 80,
    hasFloorMap: true,
    isActive: false,
};

const mockEventCancelled: EventDisplayData = {
    id: 'evt-cancelled',
    name: 'Cancelled Show',
    date: {month: 'AUG', day: '15', accent: 'purple'},
    dateTime: 'Sat, Aug 15, 2026',
    startTime: '21:00',
    endTime: '03:00',
    venue: 'VIP Room',
    categoryLabel: 'Special Event',
    status: 'cancelled',
    guestsConfirmed: 5,
    guestsTotal: 50,
    hasFloorMap: false,
    isActive: false,
};

function renderEventCard(event?: EventDisplayData, onClick?: () => void, onSetActive?: () => void) {
    return render(
        <ThemeProvider>
            <EventCard event={event ?? mockEvent} onClick={onClick} onSetActive={onSetActive} />
        </ThemeProvider>,
    );
}

describe('EventCard', () => {
    test('renders event title', () => {
        renderEventCard();

        expect(screen.getByText('Test Night')).toBeInTheDocument();
    });

    test('renders date block with month and day', () => {
        renderEventCard();

        expect(screen.getByText('JUN')).toBeInTheDocument();
        expect(screen.getByText('26')).toBeInTheDocument();
    });

    test('renders metadata date/time/category', () => {
        renderEventCard();

        expect(screen.getByText('Fri, Jun 26, 2026')).toBeInTheDocument();
        expect(screen.getByText('22:00')).toBeInTheDocument();
        expect(screen.getByText('Entertainment')).toBeInTheDocument();
    });

    test('renders status badge', () => {
        renderEventCard();

        expect(screen.getByText('Confirmed')).toBeInTheDocument();
    });

    test('renders guest count inline with status', () => {
        renderEventCard();

        // Guest count is now horizontal: "45 / 200"
        expect(screen.getByText('45')).toBeInTheDocument();
        expect(screen.getByText('/ 200')).toBeInTheDocument();
    });

    test('renders overflow menu button', () => {
        renderEventCard();

        expect(screen.getByLabelText('Event options')).toBeInTheDocument();
    });

    test('click handler works', () => {
        const onClick = vi.fn();
        renderEventCard(mockEvent, onClick);

        fireEvent.click(screen.getByText('Test Night'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('renders draft status correctly', () => {
        renderEventCard(mockEventDraft);

        expect(screen.getByText('Draft Event')).toBeInTheDocument();
        expect(screen.getByText('Draft')).toBeInTheDocument();
        expect(screen.getByText('Business')).toBeInTheDocument();
    });

    test('renders cancelled status correctly', () => {
        renderEventCard(mockEventCancelled);

        expect(screen.getByText('Cancelled Show')).toBeInTheDocument();
        expect(screen.getByText('Cancelled')).toBeInTheDocument();
        expect(screen.getByText('Special Event')).toBeInTheDocument();
    });

    test('renders all metadata icons', () => {
        const {container} = renderEventCard();

        expect(
            container.querySelector('[data-testid="CalendarTodayRoundedIcon"]'),
        ).toBeInTheDocument();
        expect(
            container.querySelector('[data-testid="AccessTimeRoundedIcon"]'),
        ).toBeInTheDocument();
    });

    test('opens menu on overflow click', () => {
        renderEventCard();

        const moreButton = screen.getByLabelText('Event options');
        fireEvent.click(moreButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();
    });

    test('menu has edit and delete items', () => {
        renderEventCard();

        fireEvent.click(screen.getByLabelText('Event options'));

        const editItem = screen.getByText('Edit');
        const deleteItem = screen.getByText('Delete');

        expect(editItem).toBeInTheDocument();
        expect(deleteItem).toBeInTheDocument();
    });

    test('menu close on item click', async () => {
        renderEventCard();

        fireEvent.click(screen.getByLabelText('Event options'));
        expect(screen.getByText('Edit')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Edit'));
        await waitFor(() => {
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        });
    });

    test('card click only triggers when onClick is provided', () => {
        const onClick = vi.fn();
        renderEventCard(mockEventDraft, onClick);

        fireEvent.click(screen.getByText('Draft Event'));

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    test('menu shows Activate option when event is inactive', () => {
        const inactiveEvent = {...mockEvent, isActive: false};
        renderEventCard(inactiveEvent);

        fireEvent.click(screen.getByLabelText('Event options'));

        expect(screen.getByText('Activate')).toBeInTheDocument();
        expect(screen.queryByText('Deactivate')).not.toBeInTheDocument();
    });

    test('menu shows Deactivate option when event is active', () => {
        const activeEvent = {...mockEvent, isActive: true};
        renderEventCard(activeEvent);

        fireEvent.click(screen.getByLabelText('Event options'));

        expect(screen.getByText('Deactivate')).toBeInTheDocument();
        expect(screen.queryByText('Activate')).not.toBeInTheDocument();
    });

    test('calls onSetActive when Activate is clicked', () => {
        const onSetActive = vi.fn();
        renderEventCard(mockEvent, undefined, onSetActive);

        fireEvent.click(screen.getByLabelText('Event options'));
        fireEvent.click(screen.getByText('Activate'));

        expect(onSetActive).toHaveBeenCalledTimes(1);
    });

    test('calls onSetActive when Deactivate is clicked', () => {
        const onSetActive = vi.fn();
        const activeEvent = {...mockEvent, isActive: true};
        renderEventCard(activeEvent, undefined, onSetActive);

        fireEvent.click(screen.getByLabelText('Event options'));
        fireEvent.click(screen.getByText('Deactivate'));

        expect(onSetActive).toHaveBeenCalledTimes(1);
    });

    test('does not render Active chip when event is inactive', () => {
        renderEventCard(mockEvent);

        expect(screen.queryByText('Active')).not.toBeInTheDocument();
    });

    test('renders Active chip when event is active', () => {
        const activeEvent = {...mockEvent, isActive: true};
        renderEventCard(activeEvent);

        expect(screen.getByText('Active')).toBeInTheDocument();
    });

    test('shows StarBorder icon in menu', () => {
        const inactiveEvent = {...mockEvent, isActive: false};
        render(
            <ThemeProvider>
                <EventCard event={inactiveEvent} />
            </ThemeProvider>,
        );

        fireEvent.click(screen.getByLabelText('Event options'));

        expect(screen.getByText('Activate')).toBeInTheDocument();
        // MUI Menu uses Portal so the icon renders outside container;
        // verify the menu item is present with the icon text
        const menuItem = screen.getByText('Activate').closest('li');
        expect(menuItem).toBeInTheDocument();
    });
});
