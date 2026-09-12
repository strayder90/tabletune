import {beforeEach, describe, expect, test, vi} from 'vitest';
import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';

import {useOnboardingGate} from '@modules/authorization/hooks/useOnboardingGate';
import venueReducer from '@redux/venue/VenueSlice';
import {setHasVenues} from '@redux/venue/VenueSlice';

const mockUseVenuesQuery = vi.hoisted(() => vi.fn());

vi.mock('@modules/venues/hooks/useVenuesQuery', () => ({
    useVenuesQuery: mockUseVenuesQuery,
}));

function createTestStore(hasVenues: boolean | null = null) {
    return configureStore({
        reducer: {
            venue: venueReducer,
        },
        preloadedState: {
            venue: {
                selectedVenueId: null,
                hasVenues,
                completedSteps: [],
            },
        },
    });
}

function renderWithStore(store: ReturnType<typeof createTestStore>) {
    const wrapper = ({children}: {children: ReactNode}) => (
        <Provider store={store}>{children}</Provider>
    );
    return {wrapper, store};
}

describe('useOnboardingGate', () => {
    beforeEach(() => {
        mockUseVenuesQuery.mockClear();
    });

    test('returns hasVenues null and isLoading true when query is pending', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            isFetching: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const store = createTestStore(null);
        const {wrapper} = renderWithStore(store);

        const {result} = renderHook(() => useOnboardingGate(), {wrapper});

        expect(result.current.hasVenues).toBeNull();
        expect(result.current.isLoading).toBe(true);
        expect(result.current.isError).toBe(false);
        expect(result.current.error).toBeNull();
    });

    test('returns hasVenues true when venues query resolves with data', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: [{id: 'v1'}],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const store = createTestStore(true);
        const {wrapper} = renderWithStore(store);

        const {result} = renderHook(() => useOnboardingGate(), {wrapper});

        expect(result.current.hasVenues).toBe(true);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
    });

    test('returns hasVenues false when venues query resolves empty', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: [],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const store = createTestStore(false);
        const {wrapper} = renderWithStore(store);

        const {result} = renderHook(() => useOnboardingGate(), {wrapper});

        expect(result.current.hasVenues).toBe(false);
        expect(result.current.isLoading).toBe(false);
        expect(result.current.isError).toBe(false);
    });

    test('returns isError true and error object on query failure', () => {
        const queryError = new Error('Firestore: permission-denied');
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            isFetching: false,
            isError: true,
            error: queryError,
            refetch: vi.fn(),
        });

        const store = createTestStore(false);
        const {wrapper} = renderWithStore(store);

        const {result} = renderHook(() => useOnboardingGate(), {wrapper});

        expect(result.current.isError).toBe(true);
        expect(result.current.error).toBe(queryError);
    });

    // Passthrough pin: isError is forwarded verbatim from useVenuesQuery — never
    // re-derived from `error !== null` (error may be nulled by the hook).
    test('isError is forwarded verbatim from useVenuesQuery (not derived from error)', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            isFetching: false,
            isError: true,
            error: null,
            refetch: vi.fn(),
        });

        const store = createTestStore(null);
        const {wrapper} = renderWithStore(store);

        const {result} = renderHook(() => useOnboardingGate(), {wrapper});

        expect(result.current.isError).toBe(true);
        expect(result.current.error).toBeNull();
    });

    test('refetch delegates to useVenuesQuery refetch', () => {
        const refetchMock = vi.fn();
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: refetchMock,
        });

        const store = createTestStore(null);
        const {wrapper} = renderWithStore(store);

        const {result} = renderHook(() => useOnboardingGate(), {wrapper});

        result.current.refetch();
        expect(refetchMock).toHaveBeenCalledOnce();
    });

    test('calls useVenuesQuery (mounts query for post-paint dispatch)', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            isFetching: true,
            isError: false,
            error: null,
            refetch: vi.fn(),
        });

        const store = createTestStore(null);
        const {wrapper} = renderWithStore(store);

        renderHook(() => useOnboardingGate(), {wrapper});

        expect(mockUseVenuesQuery).toHaveBeenCalledOnce();
    });

    test('setHasVenues dispatch from mounted query completes steps for existing owners', () => {
        const refetchMock = vi.fn();
        mockUseVenuesQuery.mockReturnValue({
            venues: [{id: 'v1'}],
            isLoading: false,
            isFetching: false,
            isError: false,
            error: null,
            refetch: refetchMock,
        });

        const store = createTestStore(null);
        const {wrapper} = renderWithStore(store);

        renderHook(() => useOnboardingGate(), {wrapper});

        // Simulate the migration dispatch that useVenuesQuery's effect would perform
        act(() => {
            store.dispatch(setHasVenues(true));
        });

        const state = store.getState();
        expect(state.venue.hasVenues).toBe(true);
        // Migration auto-completes steps for owners with empty completedSteps
        expect(state.venue.completedSteps).toEqual([1, 2, 3, 4]);
    });
});
