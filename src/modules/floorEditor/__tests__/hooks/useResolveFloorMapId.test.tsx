import React from 'react';
import {describe, expect, test, vi, beforeEach, afterEach} from 'vitest';
import {render, screen} from '@testing-library/react';

// Mock react-router-dom
const mockUseSearchParams = vi.fn();

vi.mock('react-router-dom', () => ({
    useSearchParams: () => mockUseSearchParams(),
}));

// Mock floorMaps hooks
const mockUseFloorMap = vi.fn();
const mockUseActiveFloorMap = vi.fn();

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useFloorMap: (...args: unknown[]) => mockUseFloorMap(...args),
    useActiveFloorMap: (...args: unknown[]) => mockUseActiveFloorMap(...args),
}));

vi.mock('@/hooks/useActiveVenue', () => ({
    useActiveVenue: () => ({id: 'dev-venue-001', name: 'Dev Venue', organizationId: 'dev-org-001', isLoading: false}),
}));

import {useResolveFloorMapId} from '@modules/floorEditor/hooks/useResolveFloorMapId';

/**
 * Test helper component that renders the hook result.
 */
function TestComponent({eventId}: {eventId?: string}): React.JSX.Element {
    const result = useResolveFloorMapId(eventId);

    const statusText = result.isLoading
        ? 'loading'
        : result.isError
          ? 'error'
          : (result.data?.id ?? 'no-data');

    return (
        <div>
            <span data-testid='data-status'>{statusText}</span>
        </div>
    );
}

describe('useResolveFloorMapId', () => {
    beforeEach(() => {
        // Default: no floorMap override in URL
        mockUseSearchParams.mockReturnValue([new URLSearchParams(''), vi.fn()]);
        mockUseFloorMap.mockReturnValue({data: null, isLoading: false, isError: false, error: null});
        mockUseActiveFloorMap.mockReturnValue({data: null, isLoading: false, isError: false, error: null});
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    test('calls useActiveFloorMap with DEV_VENUE_ID when floorMap override is not set and eventId is provided', () => {
        render(<TestComponent eventId='event-123' />);

        expect(mockUseActiveFloorMap).toHaveBeenCalledWith('dev-venue-001', 'dev-org-001');
    });

    test('does not return floorMap data when no active map exists', () => {
        render(<TestComponent eventId='event-123' />);

        expect(screen.getByTestId('data-status')).toHaveTextContent('no-data');
    });

    test('returns active map data when useActiveFloorMap returns data', () => {
        mockUseActiveFloorMap.mockReturnValue({
            data: {id: 'active-map-001', name: 'Main Floor'} as never,
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<TestComponent eventId='event-123' />);

        expect(screen.getByTestId('data-status')).toHaveTextContent('active-map-001');
    });

    test('calls useFloorMap with override ID when floorMap URL param is set', () => {
        mockUseSearchParams.mockReturnValue([new URLSearchParams('floorMap=override-999'), vi.fn()]);

        render(<TestComponent eventId='event-123' />);

        expect(mockUseFloorMap).toHaveBeenCalledWith('override-999');
    });

    test('returns floorMap override data when override is set', () => {
        mockUseSearchParams.mockReturnValue([new URLSearchParams('floorMap=override-999'), vi.fn()]);

        mockUseFloorMap.mockReturnValue({
            data: {id: 'override-999', name: 'Override Map'} as never,
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<TestComponent eventId='event-123' />);

        expect(screen.getByTestId('data-status')).toHaveTextContent('override-999');
    });

    test('prefers override over active map when both return data', () => {
        mockUseSearchParams.mockReturnValue([new URLSearchParams('floorMap=override-999'), vi.fn()]);

        mockUseFloorMap.mockReturnValue({
            data: {id: 'override-999', name: 'Override Map'} as never,
            isLoading: false,
            isError: false,
            error: null,
        });

        mockUseActiveFloorMap.mockReturnValue({
            data: {id: 'active-map-001', name: 'Active Map'} as never,
            isLoading: false,
            isError: false,
            error: null,
        });

        render(<TestComponent eventId='event-123' />);

        // Should return the override, not the active map
        expect(screen.getByTestId('data-status')).toHaveTextContent('override-999');
    });

    test('calls useActiveFloorMap with undefined when eventId is not provided', () => {
        render(<TestComponent />);

        expect(mockUseActiveFloorMap).toHaveBeenCalledWith(undefined, undefined);
    });

    test('calls both hooks unconditionally (rules of hooks)', () => {
        render(<TestComponent eventId='event-123' />);

        expect(mockUseFloorMap).toHaveBeenCalled();
        expect(mockUseActiveFloorMap).toHaveBeenCalled();
    });

    test('both hooks are called even without eventId', () => {
        render(<TestComponent />);

        expect(mockUseFloorMap).toHaveBeenCalled();
        expect(mockUseActiveFloorMap).toHaveBeenCalled();
    });

    test('handles loading state', () => {
        mockUseActiveFloorMap.mockReturnValue({
            data: null,
            isLoading: true,
            isError: false,
            error: null,
        });

        render(<TestComponent eventId='event-123' />);

        expect(screen.getByTestId('data-status')).toHaveTextContent('loading');
    });

    test('handles error state', () => {
        mockUseActiveFloorMap.mockReturnValue({
            data: null,
            isLoading: false,
            isError: true,
            error: new Error('Failed to load'),
        });

        render(<TestComponent eventId='event-123' />);

        expect(screen.getByTestId('data-status')).toHaveTextContent('error');
    });
});
