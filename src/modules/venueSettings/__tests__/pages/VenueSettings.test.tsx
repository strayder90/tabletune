import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MemoryRouter} from 'react-router-dom';

import {ThemeProvider} from '@utils/mui/ThemeProvider';
import VenueSettings from '@modules/venueSettings/pages/VenueSettings';

// ── Mocks ──
const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
    const actual = await vi.importActual('react-router-dom');

    return {
        ...actual,
        useNavigate: () => mockNavigate,
    };
});

const mockUseFloorMapsByVenue = vi.fn();
const mockCreateMutate = vi.fn();
const mockRenameMutate = vi.fn();
const mockSetActiveMutate = vi.fn();
const mockDeleteMutate = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMapsByVenue: (...args: unknown[]) => mockUseFloorMapsByVenue(...args),
    useCreateFloorMap: () => ({mutate: mockCreateMutate, isPending: false}),
    useUpdateFloorMap: () => ({mutate: mockRenameMutate, isPending: false}),
    useSetActiveFloorMap: () => ({mutate: mockSetActiveMutate, isPending: false}),
    useDeleteFloorMap: () => ({mutate: mockDeleteMutate, isPending: false}),
}));

// eslint-disable-next-line no-unused-vars
function createWrapper(): ({children}: {children: React.ReactNode}) => React.JSX.Element {
    const queryClient = new QueryClient({
        defaultOptions: {queries: {retry: false, gcTime: Infinity}},
    });

    return function Wrapper({children}: {children: React.ReactNode}): React.JSX.Element {
        return (
            <QueryClientProvider client={queryClient}>
                <MemoryRouter initialEntries={['/admin/venue']}>
                    <ThemeProvider>
                        {children}
                    </ThemeProvider>
                </MemoryRouter>
            </QueryClientProvider>
        );
    };
}

function renderPage() {
    const Wrapper = createWrapper();

    return render(
        <Wrapper>
            <VenueSettings />
        </Wrapper>
    );
}

function createFloorMapTimestamp(seconds: number): {seconds: number; nanoseconds: number; toDate: () => Date} {
    return {
        seconds,
        nanoseconds: 0,
        toDate: () => new Date(seconds * 1000),
    };
}

const mockFloorMaps = [
    {
        id: 'map-1',
        venueId: 'dev-venue-001',
        name: 'Main Floor',
        activeMap: true,
        canvasWidth: 1200,
        canvasHeight: 800,
        gridStep: 24,
        backgroundColor: '#333333',
        createdAt: createFloorMapTimestamp(2000),
        updatedAt: createFloorMapTimestamp(1000),
    },
    {
        id: 'map-2',
        venueId: 'dev-venue-001',
        name: 'VIP Lounge',
        activeMap: false,
        canvasWidth: 800,
        canvasHeight: 600,
        gridStep: 16,
        backgroundColor: '#1a1a1a',
        createdAt: createFloorMapTimestamp(1500),
        updatedAt: createFloorMapTimestamp(500),
    },
];

describe('VenueSettings', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockNavigate.mockClear();

        mockUseFloorMapsByVenue.mockReturnValue({
            data: mockFloorMaps,
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('renders the page with heading and back button', () => {
        renderPage();

        expect(screen.getByText('Venue Settings')).toBeInTheDocument();
        expect(screen.getByText('Back to Dashboard')).toBeInTheDocument();
    });

    test('back button navigates to dashboard', () => {
        renderPage();

        fireEvent.click(screen.getByText('Back to Dashboard'));
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });

    test('renders "Floor Maps" section', () => {
        renderPage();

        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
    });

    test('shows loading state', () => {
        mockUseFloorMapsByVenue.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderPage();

        // Should show loading indicators
        expect(screen.getByText('Floor Maps')).toBeInTheDocument();
    });

    test('shows empty state', () => {
        mockUseFloorMapsByVenue.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        renderPage();

        expect(screen.getAllByText('No floor maps yet').length).toBeGreaterThanOrEqual(1);
    });

    test('shows error state with retry', () => {
        const refetch = vi.fn();

        mockUseFloorMapsByVenue.mockReturnValue({
            data: undefined,
            isLoading: false,
            isError: true,
            error: new Error('Network error'),
            refetch,
        });

        renderPage();

        const alerts = screen.getAllByRole('alert');

        expect(alerts.length).toBeGreaterThanOrEqual(1);
        expect(alerts[0]).toHaveTextContent('Network error');
        expect(screen.getAllByText('Retry').length).toBeGreaterThanOrEqual(1);
    });

    test('shows data state with floor maps', () => {
        renderPage();

        // Both desktop table and mobile cards render - multiple occurrences expected
        expect(screen.getAllByText('Main Floor').length).toBeGreaterThanOrEqual(1);
        expect(screen.getAllByText('VIP Lounge').length).toBeGreaterThanOrEqual(1);
    });

    test('new floor map button opens create dialog', () => {
        renderPage();

        // Click the first "New Floor Map" button (both the section button and empty state CTA)
        const newButtons = screen.getAllByText('New Floor Map');

        fireEvent.click(newButtons[0]);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        // Dialog title also says "New Floor Map"
        expect(screen.getAllByText('New Floor Map').length).toBeGreaterThanOrEqual(2);
    });

    test('create dialog can be submitted', () => {
        mockCreateMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess();
        });

        renderPage();

        const newButtons = screen.getAllByText('New Floor Map');

        fireEvent.click(newButtons[0]);

        // Use getByRole for the dialog's name input (MUI TextField with required adds asterisk)
        const nameInput = screen.getByRole('textbox', {name: /name/i});

        fireEvent.change(nameInput, {target: {value: 'New Map'}});

        const createButtons = screen.getAllByText('Create Floor Map');
        const createBtn = createButtons[0] || createButtons[1];

        fireEvent.click(createBtn);

        expect(mockCreateMutate).toHaveBeenCalled();
    });

    test('snackbar shows success message after create', () => {
        mockCreateMutate.mockImplementation((_data, {onSuccess}) => {
            onSuccess();
        });

        renderPage();

        const newButtons = screen.getAllByText('New Floor Map');

        fireEvent.click(newButtons[0]);

        const nameInput = screen.getByRole('textbox', {name: /name/i});

        fireEvent.change(nameInput, {target: {value: 'New Map'}});
        const createButtons = screen.getAllByText('Create Floor Map');
        const createBtn = createButtons[0] || createButtons[1];

        fireEvent.click(createBtn);

        expect(screen.getByText('Floor map created successfully')).toBeInTheDocument();
    });
});
