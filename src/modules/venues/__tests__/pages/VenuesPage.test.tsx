import React from 'react';
import {act, render, screen} from '@testing-library/react';
import {MemoryRouter, useNavigate} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe, expect, test, vi, beforeEach} from 'vitest';

import type {Venue, FloorMap} from '@/types/firestore';
import type {CreateVenueDialogProps} from '@modules/venues/components/CreateVenueDialog';
import type {CreateFloorMapDialogProps} from '@modules/floors/types';
import type {EventFormDialogProps} from '@modules/events/types';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import VenuesPage from '@modules/venues/pages/VenuesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {completeStep} from '@redux/venue/VenueSlice';
import {selectCompletedSteps} from '@redux/venue/venueSelectors';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {formatDateTime} from '@utils/date-utils';
import {fireEvent} from '@testing-library/react';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();

const mockUseVenuesQuery = vi.hoisted(() => vi.fn());
const mockUseSelectVenue = vi.hoisted(() => vi.fn());
const mockUseCreateVenue = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockUseUpdateVenue = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockUseDeleteVenue = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockCreateVenueDialog = vi.hoisted(() => vi.fn());
const mockCreateFloorMapDialog = vi.hoisted(() => vi.fn());
const mockEventFormDialog = vi.hoisted(() => vi.fn());

vi.mock('@modules/venues/hooks/useVenuesQuery', () => ({
    useVenuesQuery: mockUseVenuesQuery,
}));

vi.mock('@modules/venues/components/CreateVenueDialog', () => ({
    default: mockCreateVenueDialog,
}));

vi.mock('@modules/floors/components/CreateFloorMapDialog', () => ({
    default: mockCreateFloorMapDialog,
}));

vi.mock('@modules/venues/hooks/useSelectVenue', () => ({
    useSelectVenue: mockUseSelectVenue,
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useCreateVenue: mockUseCreateVenue,
    useUpdateVenue: mockUseUpdateVenue,
    useDeleteVenue: mockUseDeleteVenue,
}));

const mockUseCreateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockUseFloorMapsByVenue = vi.hoisted(() => vi.fn(() => ({data: []})));

const mockUseUpdateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useCreateFloorMap: mockUseCreateFloorMap,
    useFloorMapsByVenue: mockUseFloorMapsByVenue,
    useUpdateFloorMap: mockUseUpdateFloorMap,
}));

const mockUseCreateEvent = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/events.hooks', () => ({
    useCreateEvent: mockUseCreateEvent,
}));

vi.mock('@modules/events/components/EventFormDialog', () => ({
    default: mockEventFormDialog,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', displayName: 'Test User'};

function renderComponent() {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <VenuesPage />
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

function renderComponentWithOnboardingComplete() {
    store.dispatch(login(mockUser));
    [1, 2, 3, 4].forEach(n => store.dispatch(completeStep(n)));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <VenuesPage />
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

function getLastDialogProps(): CreateVenueDialogProps {
    const calls = mockCreateVenueDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateVenueDialogProps;
}

function getLastFloorDialogProps(): CreateFloorMapDialogProps {
    const calls = mockCreateFloorMapDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateFloorMapDialogProps;
}

function getLastEventDialogProps(): EventFormDialogProps {
    const calls = mockEventFormDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as EventFormDialogProps;
}

describe('VenuesPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockCreateVenueDialog.mockImplementation(() => null);
        mockCreateFloorMapDialog.mockImplementation(() => null);
        mockEventFormDialog.mockImplementation(() => null);
        mockUseCreateFloorMap.mockReset();
        mockUseCreateFloorMap.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
        mockUseFloorMapsByVenue.mockReset();
        mockUseFloorMapsByVenue.mockReturnValue({data: []});
        mockUseUpdateFloorMap.mockReset();
        mockUseUpdateFloorMap.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
        mockUseCreateEvent.mockReset();
        mockUseCreateEvent.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
        vi.mocked(useNavigate).mockReturnValue(mockNavigate);
        mockNavigate.mockClear();
        // Reset venue state between tests
        store.dispatch({type: 'venue/setCompletedSteps', payload: []});
        store.dispatch({type: 'venue/setHasVenues', payload: null});
    });

    test('renders loading state', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        expect(container.querySelector('[class*="MuiSkeleton"]')).toBeInTheDocument();
    });

    test('renders error state', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            error: new Error('Failed to load'),
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('Error loading venues')).toBeInTheDocument();
    });

    test('renders empty state when no venues', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: [],
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('Welcome to')).toBeInTheDocument();
        expect(screen.getByText('TableTune!')).toBeInTheDocument();
    });

    test('renders venues list with header', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
            {
                id: 'v2',
                name: 'Restaurant B',
                type: 'restaurant',
                address: '456 Oak Ave',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponentWithOnboardingComplete();

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/2 venues/)).toBeInTheDocument();
        // Both should be present (in table and card)
        expect(screen.getAllByText('Club A').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Restaurant B').length).toBeGreaterThan(0);
        // ISO createdAt flows through the shared formatter (self-computed, timezone-safe)
        expect(screen.getAllByText(formatDateTime('2026-06-18T10:00:00Z')).length).toBeGreaterThan(0);
    });

    test('renders table on desktop', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponentWithOnboardingComplete();

        expect(container.querySelector('table')).toBeInTheDocument();
    });

    test('renders cards on mobile', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponentWithOnboardingComplete();

        // Grid component should exist for mobile cards
        expect(container.querySelector('[class*="MuiGrid"]')).toBeInTheDocument();
    });

    // ── View Venue wiring (onboarding completed cards) ──

    test('clicking View Venue on a completed card opens the dialog in edit mode with the first venue', () => {
        const mockVenues: Venue[] = [
            {
                id: 'v1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
            {
                id: 'v2',
                name: 'Restaurant B',
                type: 'restaurant',
                address: '456 Oak Ave',
                ownerId: 'user-1',
                createdAt: '2026-06-18T10:00:00Z',
                updatedAt: '2026-06-18T10:00:00Z',
            },
        ];

        mockUseVenuesQuery.mockReturnValue({
            venues: mockVenues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        // Step 1 completed → its card shows the View Venue action while onboarding is open
        store.dispatch(completeStep(1));

        renderComponent();

        const viewVenueButtons = screen.getAllByRole('button', {name: /^View Venue$/i});
        expect(viewVenueButtons.length).toBeGreaterThan(0);

        fireEvent.click(viewVenueButtons[0]);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        // First venue A-Z (Club A) passed for edit mode, with delete capability enabled
        expect(dialogProps.venue).toEqual(mockVenues[0]);
        expect(dialogProps.onDelete).toBeDefined();
    });

    test('clicking View Venue with no venues opens the dialog in create mode without a venue', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: [],
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        store.dispatch(completeStep(1));

        renderComponent();

        const viewVenueButton = screen.getByRole('button', {name: /^View Venue$/i});

        fireEvent.click(viewVenueButton);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        expect(dialogProps.venue).toBeUndefined();
        expect(dialogProps.onDelete).toBeUndefined();
    });

    // ── Onboarding step 2 — opens the create-floor-map dialog (same as /floor-maps 'Add Floor') ──

    function makeVenue(id: string, name: string): Venue {
        return {
            id,
            organizationId: 'org-1',
            name,
            type: 'nightclub',
            address: '123 Main St',
            ownerId: 'user-1',
            active: true,
            createdAt: '2026-06-18T10:00:00Z',
            updatedAt: '2026-06-18T10:00:00Z',
        };
    }

    function renderOnboardingWithFirstStepDone(venues: Venue[]) {
        mockUseVenuesQuery.mockReturnValue({
            venues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        // Step 1 completed → step 2 becomes the active card
        store.dispatch(completeStep(1));

        return renderComponent();
    }

    function makeFloorMap(id: string): FloorMap {
        return {
            id,
            venueId: 'v1',
            organizationId: 'org-1',
            name: 'Main Floor',
            activeMap: false,
            canvasWidth: 900,
            canvasHeight: 1300,
            gridStep: 24,
            backgroundColor: '#333333',
            createdAt: '2026-06-18T10:00:00Z',
            updatedAt: null,
            createdBy: 'user-1',
        };
    }

    function renderOnboardingWithCompletedSteps(venues: Venue[], steps: number[]) {
        mockUseVenuesQuery.mockReturnValue({
            venues,
            isLoading: false,
            error: null,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        steps.forEach(step => store.dispatch(completeStep(step)));

        return renderComponent();
    }

    interface MutateOptions {
        onSuccess?: () => void;
        onError?: (err: Error) => void;
    }

    test('clicking Start step on step 2 opens the create-floor-map dialog without completing the step', () => {
        const venues = [makeVenue('v1', 'Club A')];

        renderOnboardingWithFirstStepDone(venues);

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons.length).toBe(1);

        fireEvent.click(startButtons[0]);

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        expect(floorDialogProps.submitError).toBeNull();
        // Step must NOT be completed by merely opening the dialog
        expect(selectCompletedSteps(store.getState())).not.toContain(2);
    });

    test('does not open the create-floor-map dialog when no venue exists', () => {
        renderOnboardingWithFirstStepDone([]);

        const startButton = screen.getByRole('button', {name: /^Start step$/i});

        fireEvent.click(startButton);

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(false);
        expect(selectCompletedSteps(store.getState())).not.toContain(2);
    });

    test('submitting valid floor data creates the floor map and completes step 2 on success', () => {
        const floorMutate = vi.fn();
        mockUseCreateFloorMap.mockReturnValue({mutate: floorMutate, isPending: false});

        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Club A')]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.onSubmit).toEqual(expect.any(Function));

        act(() => {
            floorDialogProps.onSubmit({
                name: '  Main Floor  ',
                canvasWidth: 900,
                canvasHeight: 1300,
                gridStep: 24,
                backgroundColor: '',
            });
        });

        // Input mirrors useFloorMaps.handleCreate shape: first venue ids + trimmed name + color fallback
        expect(floorMutate).toHaveBeenCalledTimes(1);
        expect(floorMutate).toHaveBeenCalledWith(
            expect.objectContaining({
                venueId: 'v1',
                organizationId: 'org-1',
                name: 'Main Floor',
                activeMap: true,
                canvasWidth: 900,
                canvasHeight: 1300,
                gridStep: 24,
                backgroundColor: '#333333',
            }),
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );

        // Step not complete until mutation succeeds
        expect(selectCompletedSteps(store.getState())).not.toContain(2);

        const mutateOptions = floorMutate.mock.calls[0][1] as MutateOptions;

        act(() => {
            mutateOptions.onSuccess?.();
        });

        expect(selectCompletedSteps(store.getState())).toContain(2);
        expect(getLastFloorDialogProps().open).toBe(false);
    });

    test('surfaces mutation errors through the dialog submitError and keeps the dialog open', () => {
        const floorMutate = vi.fn();
        mockUseCreateFloorMap.mockReturnValue({mutate: floorMutate, isPending: false});

        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Club A')]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            getLastFloorDialogProps().onSubmit({
                name: 'Main Floor',
                canvasWidth: 900,
                canvasHeight: 1300,
                gridStep: 24,
                backgroundColor: '#333333',
            });
        });

        const mutateOptions = floorMutate.mock.calls[0][1] as MutateOptions;

        act(() => {
            mutateOptions.onError?.(new Error('Firestore write failed'));
        });

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        expect(floorDialogProps.submitError).toBe('Firestore write failed');
        expect(selectCompletedSteps(store.getState())).not.toContain(2);
    });

    // ── Onboarding step 4 — opens the shared events-module EventFormDialog ──

    test('clicking Start step on card 4 opens the event creation dialog without navigating', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons).toHaveLength(1);

        fireEvent.click(startButtons[0]);

        const eventDialogProps = getLastEventDialogProps();

        expect(eventDialogProps.open).toBe(true);
        // Create mode — no event prefilled
        expect(eventDialogProps.event).toBeNull();

        // Starting the step must NOT route away
        expect(mockNavigate).not.toHaveBeenCalledWith('/venues');
    });

    test('event dialog is scoped to the first venue via the venueId prop', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        expect(getLastEventDialogProps().venueId).toBe('v1');
    });

    test('clicking Go to Venues dismisses onboarding and shows the venues table', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1]);

        fireEvent.click(screen.getByRole('button', {name: /Go to Venues/i}));

        // Onboarding view leaves the DOM; the normal venues experience renders
        expect(screen.queryByRole('button', {name: /^Start step$/i})).not.toBeInTheDocument();
        expect(screen.queryByText(/Welcome to/i)).not.toBeInTheDocument();
        expect(screen.getByText('Venues')).toBeInTheDocument();
    });

    test('submitting valid event data completes step 4 without navigating', () => {
        const createMutate = vi.fn();
        mockUseCreateEvent.mockReturnValue({mutate: createMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const onSubmit = getLastEventDialogProps().onSubmit;

        expect(onSubmit).toEqual(expect.any(Function));

        act(() => {
            onSubmit({name: 'Launch Night'} as EventFormValues);
        });

        // Input mirrors formValuesToCreate shape: org = user uid, venue = first venue A-Z
        expect(createMutate).toHaveBeenCalledTimes(1);
        expect(createMutate).toHaveBeenCalledWith(
            expect.objectContaining({venueId: 'v1', organizationId: 'user-1'}),
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );

        // Step not complete until mutation succeeds
        expect(selectCompletedSteps(store.getState())).not.toContain(4);

        const mutateOptions = createMutate.mock.calls[0][1] as MutateOptions;

        act(() => {
            mutateOptions.onSuccess?.();
        });

        // Success completes step 4 WITHOUT routing — only Skip navigates to /venues.
        // Completing 4/4 flips isOnboardingComplete, so the onboarding tree (and the
        // dialog inside it) leaves the DOM entirely rather than re-rendering closed.
        expect(selectCompletedSteps(store.getState())).toContain(4);
        expect(mockNavigate).not.toHaveBeenCalledWith('/venues');
        expect(screen.queryByRole('button', {name: /^Start step$/i})).not.toBeInTheDocument();
        expect(screen.getByText('Venues')).toBeInTheDocument();
    });

    test('event creation error keeps dialog open with submitError', () => {
        const createMutate = vi.fn();
        mockUseCreateEvent.mockReturnValue({mutate: createMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            getLastEventDialogProps().onSubmit({name: 'Launch Night'} as EventFormValues);
        });

        const mutateOptions = createMutate.mock.calls[0][1] as MutateOptions;

        act(() => {
            mutateOptions.onError?.(new Error('Firestore write failed'));
        });

        const eventDialogProps = getLastEventDialogProps();

        expect(eventDialogProps.open).toBe(true);
        expect(eventDialogProps.submitError).toBe('Firestore write failed');
        expect(selectCompletedSteps(store.getState())).not.toContain(4);
    });

    test('clicking Skip for now on card 4 completes the step and navigates to /venues', () => {
        // Seed 3/4: at 4/4 the page swaps to the venues table, so card 4 (and its Skip)
        // only exists while one step is still outstanding
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        const skipButtons = screen.getAllByRole('button', {name: /^Skip for now$/i});
        expect(skipButtons).toHaveLength(1);

        fireEvent.click(skipButtons[0]);

        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/venues');
        expect(selectCompletedSteps(store.getState())).toContain(4);
    });

    // ── Completed step-2 card — View Floor (edit mode via useUpdateFloorMap) ──

    test('clicking View Floor on a completed step-2 card opens the floor dialog in edit mode with the existing floor', () => {
        const floor = makeFloorMap('fm-1');
        mockUseFloorMapsByVenue.mockReturnValue({data: [floor]});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        const viewFloorButtons = screen.getAllByRole('button', {name: /^View Floor$/i});
        expect(viewFloorButtons.length).toBeGreaterThan(0);

        fireEvent.click(viewFloorButtons[0]);

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        // floorMap prefilled → dialog renders in EDIT mode
        expect(floorDialogProps.floorMap).toEqual(floor);
    });

    test('submitting floor data in edit mode updates through useUpdateFloorMap and closes on success', () => {
        const floor = makeFloorMap('fm-1');
        const updateMutate = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue({data: [floor]});
        mockUseUpdateFloorMap.mockReturnValue({mutate: updateMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^View Floor$/i}));

        act(() => {
            getLastFloorDialogProps().onSubmit({
                name: '  Renamed Floor  ',
                canvasWidth: 800,
                canvasHeight: 1200,
                gridStep: 20,
                backgroundColor: '',
            });
        });

        // Input mirrors useUpdateFloorMap shape: mapId from fixture + trimmed name
        expect(updateMutate).toHaveBeenCalledTimes(1);
        expect(updateMutate).toHaveBeenCalledWith(
            {
                mapId: 'fm-1',
                data: {
                    name: 'Renamed Floor',
                    canvasWidth: 800,
                    canvasHeight: 1200,
                    gridStep: 20,
                    backgroundColor: '',
                },
            },
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );

        act(() => {
            (updateMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(getLastFloorDialogProps().open).toBe(false);
    });

    // Legacy edge: old behavior let users complete step 2 WITHOUT creating a floor —
    // View Floor must fall back to CREATE mode when no floor document exists.
    test('legacy edge: completed step 2 without any floor opens the dialog in create fallback mode', () => {
        mockUseFloorMapsByVenue.mockReturnValue({data: []});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^View Floor$/i}));

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        expect(floorDialogProps.floorMap).toBeUndefined();
    });

    // Guard net: with no venues, View Floor is a no-op and a dialog submit exits early
    // without touching any mutation (no venue → neither update nor create may fire).
    test('with no venues View Floor keeps the dialog closed and submits fire no mutation', () => {
        const floorMutate = vi.fn();
        const updateMutate = vi.fn();
        mockUseCreateFloorMap.mockReturnValue({mutate: floorMutate, isPending: false});
        mockUseUpdateFloorMap.mockReturnValue({mutate: updateMutate, isPending: false});

        renderOnboardingWithCompletedSteps([], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^View Floor$/i}));

        expect(getLastFloorDialogProps().open).toBe(false);

        act(() => {
            getLastFloorDialogProps().onSubmit({
                name: 'Main Floor',
                canvasWidth: 900,
                canvasHeight: 1300,
                gridStep: 24,
                backgroundColor: '',
            });
        });

        expect(updateMutate).not.toHaveBeenCalled();
        expect(floorMutate).not.toHaveBeenCalled();
    });

    test('surfaces update errors through the dialog submitError in edit mode and keeps the dialog open', () => {
        const floor = makeFloorMap('fm-1');
        const updateMutate = vi.fn();
        mockUseFloorMapsByVenue.mockReturnValue({data: [floor]});
        mockUseUpdateFloorMap.mockReturnValue({mutate: updateMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^View Floor$/i}));

        act(() => {
            getLastFloorDialogProps().onSubmit({
                name: 'Renamed Floor',
                canvasWidth: 800,
                canvasHeight: 1200,
                gridStep: 20,
                backgroundColor: '#333333',
            });
        });

        const mutateOptions = updateMutate.mock.calls[0][1] as MutateOptions;

        act(() => {
            mutateOptions.onError?.(new Error('Firestore write failed'));
        });

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        expect(floorDialogProps.submitError).toBe('Firestore write failed');
    });
});
