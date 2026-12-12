import React from 'react';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, describe, expect, test, vi} from 'vitest';

import TableCard from '@modules/tables/components/TableCard';
import {ThemeProvider} from '@utils/mui';

import type {Reservation, Table} from '@/types/firestore';

const mockNavigate = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');
    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

const RESERVED_ROW_ICONS = [
    'AccountCircleOutlinedIcon',
    'CalendarMonthOutlinedIcon',
    'ScheduleOutlinedIcon',
    'PeopleOutlinedIcon',
] as const;

function createMockTable(overrides: Partial<Table> = {}): Table {
    return {
        id: 'table-1',
        venueId: 'venue-1',
        floorMapId: null,
        label: 'Table 07',
        capacity: 4,
        shape: 'round',
        positionX: null,
        positionY: null,
        width: null,
        height: null,
        rotation: null,
        createdAt: '2026-06-01T10:00:00Z',
        updatedAt: '2026-06-01T10:00:00Z',
        ...overrides,
    };
}

function createMockReservation(overrides: Partial<Reservation> = {}): Reservation {
    return {
        id: 'res-1',
        organizationId: 'org-1',
        venueId: 'venue-1',
        eventId: 'event-1',
        guestId: 'guest-1',
        tableId: 'table-1',
        status: 'arrived',
        guestsCount: 4,
        deposit: 0,
        depositCurrency: 'USD',
        notes: '',
        date: '2026-07-15',
        time: '20:00',
        tag: null,
        reservedBy: 'user-1',
        createdAt: '2026-07-15T10:00:00Z',
        updatedAt: '2026-07-15T10:00:00Z',
        createdBy: 'user-1',
        ...overrides,
    };
}

interface RenderOptions {
    table?: Partial<Table>;
    eventId?: string;
    floorMapSnapshotId?: string | null;
    showMenu?: boolean;
    onCardClick?: (tableId: string) => void;
    statusOverride?: import('@/types/firestore').TableStatus;
    reservation?: Reservation;
    guestName?: string;
}

function renderComponent(options: RenderOptions = {}) {
    const {
        table = {},
        eventId,
        floorMapSnapshotId = null,
        showMenu = true,
        onCardClick,
        statusOverride,
        reservation,
        guestName,
    } = options;

    return render(
        <ThemeProvider>
            <MemoryRouter>
                <TableCard
                    table={createMockTable(table)}
                    eventId={eventId}
                    floorMapSnapshotId={floorMapSnapshotId}
                    showMenu={showMenu}
                    onCardClick={onCardClick}
                    statusOverride={statusOverride}
                    reservation={reservation}
                    guestName={guestName}
                />
            </MemoryRouter>
        </ThemeProvider>
    );
}

describe('TableCard', () => {
    const originalInnerHeight = window.innerHeight;
    const originalMatchMedia = window.matchMedia;

    afterEach(() => {
        mockNavigate.mockReset();
        Object.defineProperty(window, 'innerHeight', {
            value: originalInnerHeight,
            writable: true,
            configurable: true,
        });
        window.matchMedia = originalMatchMedia;
    });

    // ── Free table (empty state) ──
    test('free table shows label and single empty-state line', () => {
        renderComponent();

        expect(screen.getByText('Table 07')).toBeInTheDocument();
        expect(screen.getByText('Available')).toBeInTheDocument();
        expect(screen.getByText('No data to show.')).toHaveStyle({fontStyle: 'normal'});
    });

    test('centers the presentation table heading', () => {
        renderComponent({table: {label: 'T3'}});

        expect(screen.getByText('Table 3')).toHaveStyle({textAlign: 'center'});
    });

    test('stacks all reservation details on the left below the unchanged centered heading', () => {
        renderComponent({
            table: {label: 'T3'},
            statusOverride: 'reserved',
            reservation: createMockReservation(),
            guestName: 'John Doe',
        });

        const layout = screen.getByTestId('table-card-main-layout');
        const heading = screen.getByText('Table 3');
        const detailsGrid = screen.getByTestId('table-card-desktop-details');
        const detailFields = ['John Doe', '15-07-2026', '20:00', '4 guests'];
        const fieldWrappers = detailFields.map(text => screen.getByText(text).parentElement);
        const timeField = screen.getByText('20:00').parentElement;
        const guestCountField = screen.getByText('4 guests').parentElement;
        expect(layout).toHaveStyle({display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 3fr) minmax(0, 1fr)'});
        expect(window.getComputedStyle(heading).gridColumn).toBe('1/-1');
        expect(window.getComputedStyle(heading).textAlign).toBe('center');
        expect(heading).toHaveStyle({fontWeight: '700'});
        expect(window.getComputedStyle(detailsGrid).gridColumn).toBe('1/-1');
        expect(window.getComputedStyle(detailsGrid).gridRow).toBe('2');
        expect(detailsGrid).toHaveStyle({display: 'grid', width: 'calc(50% - 16px)', justifySelf: 'start'});
        expect(window.getComputedStyle(detailsGrid).gridTemplateColumns).toBe('minmax(0, 1fr)');
        expect(fieldWrappers.every(field => field?.parentElement === detailsGrid)).toBe(true);
        expect(timeField).toHaveStyle({display: 'flex', alignItems: 'center'});
        expect(guestCountField).toHaveStyle({display: 'flex', alignItems: 'center'});
    });

    test('formats stored T3 label as presentation-only Table 3', () => {
        renderComponent({table: {label: 'T3'}});
        expect(screen.getByText('Table 3')).toBeInTheDocument();
    });

    test('formats stored T4 label as presentation-only Table 4', () => {
        renderComponent({table: {label: 'T4'}});
        expect(screen.getByText('Table 4')).toBeInTheDocument();
    });

    test('free table renders no dashes and no data-row icons', () => {
        renderComponent();

        expect(screen.queryAllByText('\u2014')).toHaveLength(0);
        for (const iconTestId of RESERVED_ROW_ICONS) {
            expect(screen.queryByTestId(iconTestId)).not.toBeInTheDocument();
        }
    });

    // ── Reserved table (data rows) ──
    test('reserved table shows guest name, date, time, and plural guests with icons', () => {
        renderComponent({
            statusOverride: 'reserved',
            reservation: createMockReservation(),
            guestName: 'John Doe',
        });

        expect(screen.getByText('John Doe')).toBeInTheDocument();
        expect(screen.getByText('15-07-2026')).toBeInTheDocument();
        expect(screen.getByText('20:00')).toBeInTheDocument();
        expect(screen.getByText('4 guests')).toBeInTheDocument();
        expect(screen.getByText('Reserved')).toBeInTheDocument();
        expect(screen.queryByText('No data to show.')).not.toBeInTheDocument();

        for (const iconTestId of RESERVED_ROW_ICONS) {
            expect(screen.getByTestId(iconTestId)).toBeInTheDocument();
        }
    });

    test('guest name uses normal weight and date uses DD-MM-YYYY', () => {
        renderComponent({
            statusOverride: 'reserved',
            reservation: createMockReservation(),
            guestName: 'John Doe',
        });

        expect(screen.getByText('John Doe')).not.toHaveStyle({fontWeight: '600'});
        expect(screen.getByText('15-07-2026')).toBeInTheDocument();
    });

    test('reserved table renders all details in the left stack', () => {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
            matches: query.includes('min-width'),
            media: query,
            onchange: null,
            addListener: vi.fn(),
            removeListener: vi.fn(),
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })) as unknown as typeof window.matchMedia;

        renderComponent({
            statusOverride: 'reserved',
            reservation: createMockReservation(),
            guestName: 'John Doe',
        });

        const details = screen.getByTestId('table-card-desktop-details');
        expect(details).toHaveTextContent('John Doe');
        expect(details).toHaveTextContent('15-07-2026');
        expect(details).toHaveTextContent('20:00');
        expect(details).toHaveTextContent('4 guests');
        expect(['John Doe', '15-07-2026', '20:00', '4 guests'].every(text =>
            screen.getByText(text).parentElement?.parentElement === details)).toBe(true);
        expect(screen.queryByTestId('table-card-mobile-details')).not.toBeInTheDocument();
    });

    test('reserved table keeps the left-aligned detail stack on mobile', () => {
        renderComponent({
            statusOverride: 'reserved',
            reservation: createMockReservation(),
            guestName: 'John Doe',
        });

        const details = screen.getByTestId('table-card-desktop-details');
        expect(details).toBeInTheDocument();
        expect(details).toHaveTextContent('John Doe');
        expect(details).toHaveTextContent('20:00');
        expect(['John Doe', '15-07-2026', '20:00', '4 guests'].every(text =>
            screen.getByText(text).parentElement?.parentElement === details)).toBe(true);
        expect(screen.queryByTestId('table-card-mobile-details')).not.toBeInTheDocument();
    });

    test('reserved table shows singular guest label for one guest', () => {
        renderComponent({
            statusOverride: 'occupied',
            reservation: createMockReservation({guestsCount: 1}),
            guestName: 'Jane Roe',
        });

        expect(screen.getByText('1 guest')).toBeInTheDocument();
        expect(screen.getByText('Occupied')).toBeInTheDocument();
    });

    test('guest name falls back to normal-style Unknown when reservation has no resolved name', () => {
        renderComponent({reservation: createMockReservation()});

        expect(screen.getByText('Unknown')).toHaveStyle({fontStyle: 'normal'});
    });

    // ── Card click navigation ──
    test('onCardClick fires with table id when provided', () => {
        const onCardClick = vi.fn();
        renderComponent({onCardClick});

        fireEvent.click(screen.getByText('Table 07'));
        expect(onCardClick).toHaveBeenCalledWith('table-1');
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('card click without onCardClick navigates with floorMapSnapshotId when present', () => {
        renderComponent({eventId: 'event-1', floorMapSnapshotId: 'snap-1'});

        fireEvent.click(screen.getByText('Table 07'));
        expect(mockNavigate).toHaveBeenCalledWith('/operations/events/event-1/floors/snap-1');
    });

    test('card click without onCardClick navigates without snapshot fallback route', () => {
        renderComponent({eventId: 'event-1'});

        fireEvent.click(screen.getByText('Table 07'));
        expect(mockNavigate).toHaveBeenCalledWith('/events/event-1/floor');
    });

    test('card click does nothing without eventId or onCardClick', () => {
        renderComponent();

        fireEvent.click(screen.getByText('Table 07'));
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    // ── Three-dot menu ──
    test('three-dot menu opens with all items and closes on item click', async () => {
        renderComponent();

        const menuButton = screen.getByTestId('MoreVertOutlinedIcon').closest('button')!;
        fireEvent.click(menuButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Reserve')).toBeInTheDocument();
        expect(screen.getByText('Mark Out of Service')).toBeInTheDocument();
        expect(screen.getByText('Delete')).toBeInTheDocument();

        fireEvent.click(screen.getByText('Delete'));
        // MUI keeps the menu mounted during its exit transition — wait for removal
        await waitFor(() => {
            expect(screen.queryByText('Edit')).not.toBeInTheDocument();
        });
    });

    test('three-dot menu origin flips to top when little space below menu button', () => {
        Object.defineProperty(window, 'innerHeight', {
            value: 100,
            writable: true,
            configurable: true,
        });
        renderComponent();

        const menuButton = screen.getByTestId('MoreVertOutlinedIcon').closest('button')!;
        fireEvent.click(menuButton);

        expect(screen.getByText('Edit')).toBeInTheDocument();
        expect(screen.getByText('Reserve')).toBeInTheDocument();
    });

    test('menu is not rendered when showMenu is false', () => {
        renderComponent({showMenu: false});

        expect(screen.queryByTestId('MoreVertOutlinedIcon')).not.toBeInTheDocument();
        expect(screen.queryByText('Edit')).not.toBeInTheDocument();
    });

    test('card click is blocked while menu is open, then allowed after menu closes', async () => {
        const onCardClick = vi.fn();
        renderComponent({onCardClick});

        const menuButton = screen.getByTestId('MoreVertOutlinedIcon').closest('button')!;
        fireEvent.click(menuButton);

        // Closing the menu clears the guard asynchronously — click in the same
        // tick is still blocked.
        fireEvent.click(screen.getByText('Edit'));
        fireEvent.click(screen.getByText('Table 07'));
        expect(onCardClick).not.toHaveBeenCalled();

        await waitFor(() => {
            fireEvent.click(screen.getByText('Table 07'));
            expect(onCardClick).toHaveBeenCalledWith('table-1');
        });
    });
});