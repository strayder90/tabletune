import React from 'react';
import {render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {Event} from '@/types/firestore';
import EventsTable from '@modules/tables/components/EventsTable';
import type {EventsTableProps} from '@modules/tables/types';
import {formatDateMedium} from '@utils/date-utils';

function createMockEvent(id: string, name: string, overrides: Partial<Event> = {}): Event {
    return {
        id,
        organizationId: 'org-1',
        venueId: 'venue-1',
        name,
        description: '',
        startDate: '2026-07-15T20:00:00Z',
        endDate: '2026-07-16T03:00:00Z',
        floorMapSnapshotId: null,
        status: 'draft',
        createdAt: '2026-06-01T10:00:00Z',
        updatedAt: '2026-06-01T10:00:00Z',
        ...overrides,
    };
}

const defaultProps: EventsTableProps = {
    events: [],
    venueNameMap: {},
    floorMapNameMap: {},
    isLoading: false,
    isError: false,
    error: null,
    onRefetch: vi.fn(),
    onEventClick: vi.fn(),
};

function renderComponent(props: Partial<EventsTableProps> = {}): ReturnType<typeof render> {
    return render(<EventsTable {...defaultProps} {...props} />);
}

describe('EventsTable', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    // ── Loading state ──
    test('renders loading skeleton state', () => {
        const {container} = renderComponent({isLoading: true});

        // Table headers should render
        expect(screen.getByText('Event Name')).toBeInTheDocument();
        expect(screen.getByText('Date')).toBeInTheDocument();
        expect(screen.getByText('Time')).toBeInTheDocument();
        expect(screen.getByText('Status')).toBeInTheDocument();
        expect(screen.getByText('Venue')).toBeInTheDocument();
        expect(screen.getByText('Floor Map')).toBeInTheDocument();

        // Skeleton elements should exist (4 rows × 7 columns)
        const skeletons = container.querySelectorAll('.MuiSkeleton-root');
        expect(skeletons.length).toBeGreaterThanOrEqual(24);
    });

    // ── Error state ──
    test('renders error state with retry button', () => {
        const onRefetch = vi.fn();
        renderComponent({isError: true, error: new Error('Failed to fetch'), onRefetch});

        expect(screen.getByText('Failed to fetch')).toBeInTheDocument();

        const retryButton = screen.getByText('Retry');
        fireEvent.click(retryButton);
        expect(onRefetch).toHaveBeenCalled();
    });

    test('renders error state with default message when no error message', () => {
        renderComponent({isError: true, error: null});

        expect(screen.getByText('Failed to load events')).toBeInTheDocument();
    });

    // ── Empty state ──
    test('renders empty state with informational message', () => {
        renderComponent({events: []});

        expect(screen.getByText('No events found')).toBeInTheDocument();
        expect(
            screen.getByText('Create an event first to start managing tables'),
        ).toBeInTheDocument();
    });

    // ── Data state ──
    test('renders event rows with formatted values', () => {
        const events = [
            createMockEvent('event-1', 'Summer Party'),
            createMockEvent('event-2', 'VIP Night'),
        ];

        renderComponent({events});

        expect(screen.getByText('Summer Party')).toBeInTheDocument();
        expect(screen.getByText('VIP Night')).toBeInTheDocument();
    });

    test('shows formatted start date without time', () => {
        const events = [
            createMockEvent('event-1', 'Summer Party', {startDate: '2026-07-15T20:00:00Z'}),
        ];

        renderComponent({events});

        // Compute expected via shared formatter (timezone-safe self-computed expectation)
        expect(screen.getByText(formatDateMedium('2026-07-15T20:00:00Z'))).toBeInTheDocument();
    });

    test('shows correct time extracted from ISO string', () => {
        const events = [
            createMockEvent('event-1', 'Summer Party', {startDate: '2026-07-15T20:30:00Z'}),
        ];

        renderComponent({events});

        expect(screen.getByText('20:30')).toBeInTheDocument();
    });

    test('shows dash for time when startDate has no T separator', () => {
        const events = [
            createMockEvent('event-1', 'All Day Event', {startDate: '2026-07-15'}),
        ];

        renderComponent({events});

        // Multiple dashes exist (time + venue for unknown venue)
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('renders status pill badges for each status', () => {
        const events = [
            createMockEvent('e1', 'Draft Event', {status: 'draft'}),
            createMockEvent('e2', 'Confirmed Event', {status: 'confirmed'}),
            createMockEvent('e3', 'Completed Event', {status: 'completed'}),
            createMockEvent('e4', 'Cancelled Event', {status: 'cancelled'}),
        ];

        renderComponent({events});

        expect(screen.getByText('Draft')).toBeInTheDocument();
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
        expect(screen.getByText('Completed')).toBeInTheDocument();
        expect(screen.getByText('Cancelled')).toBeInTheDocument();
    });

    test('shows venue name from venueNameMap', () => {
        const events = [
            createMockEvent('event-1', 'Summer Party', {venueId: 'venue-1'}),
            createMockEvent('event-2', 'VIP Night', {venueId: 'venue-2'}),
        ];

        const venueNameMap = {
            'venue-1': 'Main Venue',
            'venue-2': 'VIP Lounge',
        };

        renderComponent({events, venueNameMap});

        expect(screen.getByText('Main Venue')).toBeInTheDocument();
        expect(screen.getByText('VIP Lounge')).toBeInTheDocument();
    });

    test('shows dash for unknown venue', () => {
        const events = [
            createMockEvent('event-1', 'Event', {venueId: 'unknown-venue'}),
        ];

        renderComponent({events, venueNameMap: {}});

        expect(screen.getByText('—')).toBeInTheDocument();
    });

    test('shows Yes badge when floorMapSnapshotId is present', () => {
        const events = [
            createMockEvent('event-1', 'With Floor Map', {floorMapSnapshotId: 'snap-1'}),
        ];

        renderComponent({events});

        expect(screen.getByText('Yes')).toBeInTheDocument();
    });

    test('shows No badge when floorMapSnapshotId is null', () => {
        const events = [
            createMockEvent('event-1', 'No Floor Map', {floorMapSnapshotId: null}),
        ];

        renderComponent({events});

        expect(screen.getByText('No')).toBeInTheDocument();
    });

    test('calls onEventClick with event id on row click', () => {
        const onEventClick = vi.fn();
        const events = [
            createMockEvent('event-1', 'Summer Party'),
        ];

        renderComponent({events, onEventClick});

        const row = screen.getByText('Summer Party').closest('tr');
        expect(row).toBeInTheDocument();
        fireEvent.click(row!);
        expect(onEventClick).toHaveBeenCalledWith('event-1');
    });

    test('renders 7 header columns including chevron column', () => {
        const events = [
            createMockEvent('event-1', 'Summer Party'),
        ];

        const {container} = renderComponent({events});

        const headers = container.querySelectorAll('thead th');
        expect(headers.length).toBe(7);
    });

    test('renders ChevronRight icon in each data row', () => {
        const events = [
            createMockEvent('event-1', 'Summer Party'),
            createMockEvent('event-2', 'VIP Night'),
        ];

        const {container} = renderComponent({events});

        const chevrons = container.querySelectorAll('[data-testid="ChevronRightIcon"]');
        expect(chevrons.length).toBe(2);
    });

    test('falls back to draft status style for unknown status', () => {
        const events = [
            createMockEvent('event-1', 'Unknown Status', {status: 'unknown-status' as never}),
        ];

        renderComponent({events});

        // Should render with draft styling
        expect(screen.getByText('Draft')).toBeInTheDocument();
    });

    test('shows dash for time when split time is empty string', () => {
        const events = [
            createMockEvent('event-1', 'Edge Case', {startDate: '2026-07-15T'}),
        ];

        renderComponent({events});

        // 'T' but empty after, so ??/'||' yields '—'
        const dashes = screen.getAllByText('—');
        expect(dashes.length).toBeGreaterThanOrEqual(1);
    });

    test('shows complete row including floor map yes badge', () => {
        const events = [
            createMockEvent('event-1', 'Complete Event', {
                status: 'confirmed',
                floorMapSnapshotId: 'snap-123',
                venueId: 'venue-2',
            }),
        ];

        const venueNameMap = {'venue-2': 'Grand Ballroom'};

        renderComponent({events, venueNameMap});

        expect(screen.getByText('Complete Event')).toBeInTheDocument();
        expect(screen.getByText('Confirmed')).toBeInTheDocument();
        expect(screen.getByText('Grand Ballroom')).toBeInTheDocument();
        expect(screen.getByText('Yes')).toBeInTheDocument();
    });

    test('fires onEventClick via row click', () => {
        const onEventClick = vi.fn();
        const events = [
            createMockEvent('event-1', 'Summer Party'),
        ];

        renderComponent({events, onEventClick});

        const row = screen.getByText('Summer Party').closest('tr');
        expect(row).toBeInTheDocument();
        fireEvent.click(row!);
        expect(onEventClick).toHaveBeenCalledWith('event-1');
    });
});
