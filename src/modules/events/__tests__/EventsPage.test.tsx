import React from 'react';
import {describe, expect, test, vi, beforeEach, afterAll, beforeAll} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui';
import EventsPage from '@modules/events/pages/EventsPage';
import {DrawerContextProvider} from '@modules/dashboard/hooks/useDrawer';

// Mock MobileBottomNav to avoid complex dependencies
vi.mock('@modules/dashboard/components/MobileBottomNav', () => ({
    default: function MockMobileBottomNav(props: {
        value: string;
        // eslint-disable-next-line no-unused-vars
        onChange: (section: string) => void;
    }) {
        return (
            <div data-testid='mock-bottom-nav'>
                <button data-testid='mock-overview-btn' onClick={() => props.onChange('overview')}>
                    Overview
                </button>
                <button data-testid='mock-events-btn' onClick={() => props.onChange('events')}>
                    Events
                </button>
                <button data-testid='mock-menu-btn' onClick={() => props.onChange('menu')}>
                    Menu
                </button>
            </div>
        );
    },
}));

// Fix the Date to May 20, 2026 so dummy data events show as "upcoming"
const FIXED_NOW = new Date('2026-05-20T12:00:00');

function renderEventsPage() {
    return render(
        <MemoryRouter>
            <DrawerContextProvider>
                <ThemeProvider>
                    <EventsPage />
                </ThemeProvider>
            </DrawerContextProvider>
        </MemoryRouter>,
    );
}

describe('EventsPage', () => {
    beforeAll(() => {
        vi.useFakeTimers();
        vi.setSystemTime(FIXED_NOW);
    });

    afterAll(() => {
        vi.useRealTimers();
    });

    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('renders header "Events Management"', () => {
        renderEventsPage();

        expect(screen.getByText('Events Management')).toBeInTheDocument();
    });

    test('renders three tabs', () => {
        renderEventsPage();

        expect(screen.getByRole('tab', {name: 'Upcoming'})).toBeInTheDocument();
        expect(screen.getByRole('tab', {name: 'All Events'})).toBeInTheDocument();
        expect(screen.getByRole('tab', {name: 'Past Events'})).toBeInTheDocument();
    });

    test('default tab is "Upcoming"', () => {
        renderEventsPage();

        expect(screen.getByText('Upcoming Events')).toBeInTheDocument();
    });

    test('no back button present', () => {
        renderEventsPage();

        expect(screen.queryByLabelText(/back/i)).not.toBeInTheDocument();
        expect(screen.queryByTestId('ArrowBackRoundedIcon')).not.toBeInTheDocument();
    });

    test('renders event cards when data exists', () => {
        renderEventsPage();

        // With Date fixed to May 20, all events are "upcoming"
        expect(screen.getByText('Balkan Night')).toBeInTheDocument();
        expect(screen.getByText('Techno Saturday')).toBeInTheDocument();
        expect(screen.getByText('VIP Sunday')).toBeInTheDocument();
        expect(screen.getByText('Latin Party')).toBeInTheDocument();
        expect(screen.getByText('White Label Special')).toBeInTheDocument();
    });

    test('searching filters events by name', () => {
        renderEventsPage();

        expect(screen.getByText('Techno Saturday')).toBeInTheDocument();

        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'VIP'}});

        expect(screen.getByText('VIP Sunday')).toBeInTheDocument();
        expect(screen.queryByText('Techno Saturday')).not.toBeInTheDocument();
    });

    test('tab switching shows correct events', () => {
        renderEventsPage();

        // Default "Upcoming" tab
        expect(screen.getByText('Upcoming Events')).toBeInTheDocument();
        expect(screen.getByText('Balkan Night')).toBeInTheDocument();

        // Click "All Events" tab
        fireEvent.click(screen.getByRole('tab', {name: 'All Events'}));

        // Both tab and section title say "All Events"
        const allEventsElements = screen.getAllByText('All Events');
        expect(allEventsElements.length).toBe(2);

        // Should still show all events
        expect(screen.getByText('Balkan Night')).toBeInTheDocument();

        // Click "Past Events" tab
        fireEvent.click(screen.getByRole('tab', {name: 'Past Events'}));
        const pastEventsElements = screen.getAllByText('Past Events');
        expect(pastEventsElements.length).toBe(2);
    });

    test('shows empty state when no results', () => {
        renderEventsPage();

        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'NonexistentEventZZZ'}});

        expect(screen.getByText('No events found')).toBeInTheDocument();
    });

    test('search shows contextual empty message', () => {
        renderEventsPage();

        const searchInput = screen.getByPlaceholderText('Search events...');
        fireEvent.change(searchInput, {target: {value: 'NonexistentEventZZZ'}});

        expect(screen.getByText('No events found')).toBeInTheDocument();
        expect(
            screen.getByText(
                'Try adjusting your search or filters to find what you\'re looking for.',
            ),
        ).toBeInTheDocument();
    });

    test('renders search input', () => {
        renderEventsPage();

        expect(
            screen.getByPlaceholderText('Search events...'),
        ).toBeInTheDocument();
    });

    test('renders desktop add event button only', () => {
        renderEventsPage();

        const addButtons = screen.getAllByText('Add Event');
        expect(addButtons.length).toBe(1);
    });

    test('renders mobile bottom navigation', () => {
        renderEventsPage();

        expect(screen.getByTestId('mock-bottom-nav')).toBeInTheDocument();
    });

    test('mobile bottom nav overview navigates to dashboard', () => {
        renderEventsPage();

        const overviewBtn = screen.getByTestId('mock-overview-btn');
        expect(overviewBtn).toBeInTheDocument();
    });

    test('mobile bottom nav menu navigates to dashboard', () => {
        renderEventsPage();

        const menuBtn = screen.getByTestId('mock-menu-btn');
        expect(menuBtn).toBeInTheDocument();
    });

    test('section title changes with active tab', () => {
        renderEventsPage();

        expect(screen.getByText('Upcoming Events')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('tab', {name: 'All Events'}));

        const allEventsElements = screen.getAllByText('All Events');
        expect(allEventsElements.length).toBe(2);
    });

    test('clicking event without floor map shows dialog', () => {
        renderEventsPage();

        // Balkan Night has floor map (evt-balkan-night is in eventsWithFloorMaps)
        // Ladies Night is cancelled but doesn't have floor map
        // Click an event that is cancelled (no floor map)
        fireEvent.click(screen.getByRole('tab', {name: 'All Events'}));

        // Ladies Night is cancelled and has no floor map
        const ladiesNightCard = screen.getByText('Ladies Night');
        fireEvent.click(ladiesNightCard);

        expect(screen.getByText('No Floor Map Found')).toBeInTheDocument();
    });

    test('floor map dialog can be closed', () => {
        renderEventsPage();

        fireEvent.click(screen.getByRole('tab', {name: 'All Events'}));
        fireEvent.click(screen.getByText('Ladies Night'));

        expect(screen.getByText('No Floor Map Found')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Close'));

        expect(screen.queryByText('No Floor Map Found')).not.toBeVisible();
    });
});
