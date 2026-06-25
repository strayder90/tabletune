import React from 'react';
import {describe, expect, test, vi, beforeEach} from 'vitest';
import {render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';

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

import VenueFloorEditorPage from '@modules/floorEditor/pages/VenueFloorEditorPage';

function renderAtRoute(route: string) {
    const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

    render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter initialEntries={[route]}>
                <Routes>
                    <Route
                        path='admin/venue/floors/:floorMapId/edit'
                        element={<VenueFloorEditorPage />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    );
}

describe('VenueFloorEditorPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUseMediaQuery.mockReturnValue(false);
        MockFloorEditorShell.mockClear();
        MockFloorEditorShell.mockReturnValue(<div data-testid='floor-editor-shell'>FloorEditorShell</div>);
    });

    test('shows mobile unavailable screen on mobile viewport', () => {
        mockUseMediaQuery.mockReturnValue(true);
        mockUseFloorMap.mockReturnValue({
            data: null,
            isLoading: false,
            isError: false,
            error: null,
        });

        renderAtRoute('/admin/venue/floors/map-1/edit');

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

        renderAtRoute('/admin/venue/floors/map-1/edit');

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByTestId('floor-editor-shell')).not.toBeInTheDocument();
    });

    test('shows error text', () => {
        mockUseFloorMap.mockReturnValue({
            data: null,
            isLoading: false,
            isError: true,
            error: new Error('Not found'),
        });

        renderAtRoute('/admin/venue/floors/map-1/edit');

        expect(screen.getByText('Failed to load floor plan')).toBeInTheDocument();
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

        renderAtRoute('/admin/venue/floors/map-1/edit');

        expect(screen.getByTestId('floor-editor-shell')).toBeInTheDocument();
        const callArg = MockFloorEditorShell.mock.calls[0][0];

        expect(callArg).toMatchObject({
            floorMapId: 'map-1',
            activeMap: mockData,
            eventId: '',
        });
    });
});
