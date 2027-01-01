import {describe, expect, test, vi, beforeEach} from 'vitest';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

import VenueFloorEditorPage from '@modules/floorEditor/pages/VenueFloorEditorPage';

// Dynamic mock for useMediaQuery
const mockUseMediaQuery = vi.fn().mockReturnValue(false);

vi.mock('@mui/material', async () => {
    const actual = await vi.importActual<typeof import('@mui/material')>('@mui/material');

    return {
        ...actual,
        useMediaQuery: (...args: unknown[]) => mockUseMediaQuery(...args),
    };
});

// Mock FloorEditorShell
const MockFloorEditorShell = vi.fn();

vi.mock('@modules/floorEditor/components/FloorEditorShell', () => ({
    default: (...args: unknown[]) => MockFloorEditorShell(...args),
}));

// Mock useFloorMap
const mockUseFloorMap = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
}));

const mockTablesLoading = vi.fn().mockReturnValue(false);

vi.mock('@/hooks/tables.hooks', () => ({
    useTablesByFloorMap: () => ({isLoading: mockTablesLoading()}),
}));

function renderAtRoute(route: string) {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

    render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[route]}>
                <Routes>
                    <Route
                        path='floor-maps/floors/:floorMapId/edit'
                        element={<VenueFloorEditorPage />}
                    />
                    <Route path='floor-maps' element={<div>Floor Maps List</div>} />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('VenueFloorEditorPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseMediaQuery.mockReturnValue(false);
        mockTablesLoading.mockReturnValue(false);
        MockFloorEditorShell.mockClear();
        MockFloorEditorShell.mockReturnValue(<div data-testid='floor-editor-shell'>FloorEditorShell</div>);
    });

    test('shows mobile unavailable screen on mobile viewport', () => {
        mockUseMediaQuery.mockReturnValue(true);
        mockUseFloorMap.mockReturnValue({
            data: {id: 'map-1'},
            isLoading: false,
            isError: false,
            error: null,
        });

        renderAtRoute('/floor-maps/floors/map-1/edit');

        expect(screen.getByText('Floor Plan Editor Unavailable')).toBeInTheDocument();
        expect(screen.getByText('Back to Floor Maps')).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('shows loading spinner', () => {
        mockUseFloorMap.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        renderAtRoute('/floor-maps/floors/map-1/edit');

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('keeps loading until the tables have arrived too', () => {
        mockUseFloorMap.mockReturnValue({data: {id: 'map-1', venueId: 'v'}, isLoading: false, isError: false});
        mockTablesLoading.mockReturnValue(true);

        renderAtRoute('/floor-maps/floors/map-1/edit');

        expect(screen.getByRole('progressbar', {name: 'Loading floor plan'})).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('shows error text', () => {
        mockUseFloorMap.mockReturnValue({
            data: null,
            isLoading: false,
            isError: true,
            error: new Error('Not found'),
        });

        renderAtRoute('/floor-maps/floors/map-1/edit');

        expect(screen.getByText('Unable to load the floor')).toBeInTheDocument();
        const dialog = screen.getByRole('alertdialog');
        expect(within(dialog).getByRole('button', {name: 'Back to Floor Maps'})).toBeInTheDocument();
    });

    test.each([false, true])('shows a missing-floor error and a link back on mobile=%s', (isMobile) => {
        mockUseMediaQuery.mockReturnValue(isMobile);
        mockUseFloorMap.mockReturnValue({data: null, isLoading: false, isError: false});

        renderAtRoute('/floor-maps/floors/missing/edit');

        const dialog = screen.getByRole('alertdialog');
        expect(within(dialog).getByText(/This entry no longer exists/)).toBeInTheDocument();
        expect(within(dialog).queryByRole('button', {name: 'Cancel'})).not.toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
        fireEvent.click(within(dialog).getByRole('button', {name: 'Back to Floor Maps'}));
        expect(screen.getByText('Floor Maps List')).toBeInTheDocument();
    });

    test('waits for the floor query before deciding that a floor is missing', () => {
        mockUseFloorMap.mockReturnValue({data: undefined, isLoading: false, isError: false});

        renderAtRoute('/floor-maps/floors/map-1/edit');

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Floor plan not found')).not.toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('renders FloorEditorShell with correct props when data is loaded', () => {
        const mockData = {
            id: 'map-1',
            name: 'Test Floor',
            venueId: 'dev-venue-001',
            activeMap: true,
            canvasWidth: 1200,
            canvasHeight: 800,
            gridStep: 8,
            backgroundColor: '#333333',
            createdAt: '20.06.2026',
            updatedAt: '20.06.2026',
        };

        mockUseFloorMap.mockReturnValue({
            data: mockData,
            isLoading: false,
            isError: false,
            error: null,
        });

        renderAtRoute('/floor-maps/floors/map-1/edit');

        expect(screen.getByTestId('floor-editor-shell')).toBeInTheDocument();
        const callArg = MockFloorEditorShell.mock.calls[0][0];

        expect(callArg).toMatchObject({
            floorMapId: 'map-1',
            activeMap: mockData,
            eventId: '',
        });
    });

    test('leads back to the floor maps from a phone', () => {
        mockUseMediaQuery.mockReturnValue(true);
        mockUseFloorMap.mockReturnValue({data: {id: 'map-1'}, isLoading: false, isError: false, error: null});
        renderAtRoute('/floor-maps/floors/map-1/edit');
        fireEvent.click(screen.getByRole('button', {name: 'Back to Floor Maps'}));
        expect(screen.getByText('Floor Maps List')).toBeInTheDocument();
    });

    test('opens a floor that was imported, and leaves to the list', () => {
        mockUseFloorMap.mockReturnValue({data: {id: 'map-1'}, isLoading: false, isError: false, error: null});
        MockFloorEditorShell.mockImplementation(({floorMapId, onExit, onImported}: {floorMapId: string; onExit: () => void; onImported: (id: string) => void}) => <>
            <p>Editing {floorMapId}</p><button onClick={onExit}>Exit</button><button onClick={() => onImported('copy')}>Import</button></>);
        renderAtRoute('/floor-maps/floors/map-1/edit');
        fireEvent.click(screen.getByText('Import'));
        expect(screen.getByText('Editing copy')).toBeInTheDocument();
        fireEvent.click(screen.getByText('Exit'));
        expect(screen.getByText('Floor Maps List')).toBeInTheDocument();
    });
});
