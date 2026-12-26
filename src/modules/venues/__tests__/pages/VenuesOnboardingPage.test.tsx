import React from 'react';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, useNavigate} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {afterEach, beforeEach, describe, expect, test, vi} from 'vitest';

import type {FloorMap, Venue} from '@/types/firestore';
import type {ErrorDialogProps} from '@modules/app/types';
import type {CreateVenueDialogProps} from '@modules/venues/components/CreateVenueDialog';
import type {CreateFloorMapDialogProps} from '@modules/floors/types';
import type {EventFormDialogProps} from '@modules/events/types';
import type {EventFormValues} from '@modules/events/validation/eventFormSchema';
import type {CreateStaffDialogProps, CreateStaffInput} from '@modules/staff/types';
import VenuesOnboardingPage from '@modules/venues/pages/VenuesOnboardingPage';
import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {completeStep, setCompletedSteps} from '@redux/venue/VenueSlice';
import {selectCompletedSteps} from '@redux/venue/venueSelectors';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';

void VenuesOnboardingPage;

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();

// MUI useMediaQuery drives the mobile/desktop branch switch. jsdom lacks
// matchMedia, so stub it per query string. Empirically verified MUI v9 query
// strings: down('sm') → '(max-width:599.95px)', up('sm') → '(min-width:600px)',
// up('xs') → '(min-width:0px)'. Desktop default matches up('xs') + up('sm');
// only down('sm') flips true for mobile.
const originalMatchMedia = window.matchMedia;

function createMatchMediaStub(isMobile: boolean): typeof window.matchMedia {
    return ((query: string) => ({
        matches:
            query === '(min-width:0px)' ||
            (isMobile ? query === '(max-width:599.95px)' : query === '(min-width:600px)'),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
}

function mockDesktopViewport(): void {
    window.matchMedia = createMatchMediaStub(false);
}

function mockMobileViewport(): void {
    window.matchMedia = createMatchMediaStub(true);
}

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

vi.mock('@modules/venues/hooks/useVenuesQuery', () => ({
    useVenuesQuery: mockUseVenuesQuery,
}));

vi.mock('@modules/venues/hooks/useSelectVenue', () => ({
    useSelectVenue: mockUseSelectVenue,
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useCreateVenue: mockUseCreateVenue,
    useCreateAssignedVenue: mockUseCreateVenue,
    useUpdateVenue: mockUseUpdateVenue,
    useDeleteVenue: mockUseDeleteVenue,
}));

// Step 3 — staff creation through the auto-id user mutation
const mockUseCreateUserAccount = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/users.hooks', () => ({
    useCreateUserAccount: mockUseCreateUserAccount,
    useUser: mockUseUser,
    useUsersByOrganization: () => ({data: undefined}),
}));

// Both owner-bootstrap call sites delegate to the shared module-local hook
const mockUseUser = vi.hoisted(() => vi.fn((): {data?: Record<string, unknown>} => ({data: undefined})));
const mockEnsureOwnerUserDoc = vi.hoisted(() => vi.fn(() => 'present' as const));
const mockUseEnsureOwnerUserDoc = vi.hoisted(() => vi.fn(() => mockEnsureOwnerUserDoc));

vi.mock('@modules/venues/hooks/useEnsureOwnerUserDoc', () => ({
    useEnsureOwnerUserDoc: mockUseEnsureOwnerUserDoc,
}));

const mockUseCreateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

const mockUseFloorMapsByVenue = vi.hoisted(() => vi.fn((): {data: FloorMap[]} => ({data: []})));

const mockUseUpdateFloorMap = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/floorMaps.hooks', () => ({
    useCreateFloorMap: mockUseCreateFloorMap,
    useFloorMapsByVenue: mockUseFloorMapsByVenue,
    useUpdateFloorMap: mockUseUpdateFloorMap,
}));

const mockUseRoles = vi.hoisted(() => vi.fn(() => ({data: undefined})));

vi.mock('@/hooks/roles.hooks', () => ({useRoles: mockUseRoles}));

const mockUseCreateEvent = vi.hoisted(() => vi.fn(() => ({
    mutate: vi.fn(),
    isPending: false,
})));

vi.mock('@/hooks/events.hooks', () => ({
    useCreateEvent: mockUseCreateEvent,
}));

const mockCreateVenueDialog = vi.hoisted(() => vi.fn());
const mockCreateStaffDialog = vi.hoisted(() => vi.fn());
const mockCreateFloorMapDialog = vi.hoisted(() => vi.fn());
const mockEventFormDialog = vi.hoisted(() => vi.fn());
const mockErrorDialog = vi.hoisted(() => vi.fn());

vi.mock('@modules/venues/components/CreateVenueDialog', () => ({
    default: mockCreateVenueDialog,
}));

vi.mock('@modules/staff/components/CreateStaffDialog', () => ({
    default: mockCreateStaffDialog,
}));

vi.mock('@modules/floors/components/CreateFloorMapDialog', () => ({
    default: mockCreateFloorMapDialog,
}));

vi.mock('@modules/events/components/EventFormDialog', () => ({
    default: mockEventFormDialog,
}));

vi.mock('@modules/app/components/ErrorDialog', () => ({
    default: mockErrorDialog,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function renderComponent() {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <VenuesOnboardingPage />
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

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

function renderOnboardingWithFirstStepDone(venues: Venue[]) {
    mockUseVenuesQuery.mockReturnValue({
        venues,
        isLoading: false,
        error: null,
        refetch: vi.fn(),
    });
    mockUseSelectVenue.mockReturnValue(vi.fn());

    // Step 1 completed → step 2 becomes the active card
    store.dispatch(completeStep(1));

    return renderComponent();
}

function renderOnboardingWithCompletedSteps(venues: Venue[], steps: number[]) {
    mockUseVenuesQuery.mockReturnValue({
        venues,
        isLoading: false,
        error: null,
        refetch: vi.fn(),
    });
    mockUseSelectVenue.mockReturnValue(vi.fn());

    steps.forEach(step => store.dispatch(completeStep(step)));

    return renderComponent();
}

function getLastDialogProps(): CreateVenueDialogProps {
    const calls = mockCreateVenueDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateVenueDialogProps;
}

function getLastStaffDialogProps(): CreateStaffDialogProps {
    const calls = mockCreateStaffDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateStaffDialogProps;
}

function getLastFloorDialogProps(): CreateFloorMapDialogProps {
    const calls = mockCreateFloorMapDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateFloorMapDialogProps;
}

const launchNight = {name: 'Launch Night', startDate: '2099-06-15', startTime: '20:00', endTime: '02:00'} as EventFormValues;

function getLastEventDialogProps(): EventFormDialogProps {
    const calls = mockEventFormDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as EventFormDialogProps;
}

function getLastErrorDialogProps(): ErrorDialogProps {
    const calls = mockErrorDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as ErrorDialogProps;
}

interface MutateOptions {
    onSuccess?: () => void;
    onError?: (err: Error) => void;
}

function resetPageTestState(): void {
    vi.clearAllMocks();
    mockCreateVenueDialog.mockImplementation(() => null);
    mockCreateStaffDialog.mockImplementation(() => null);
    mockCreateFloorMapDialog.mockImplementation(() => null);
    mockEventFormDialog.mockImplementation(() => null);
    mockErrorDialog.mockImplementation(() => null);
    mockUseCreateFloorMap.mockReset();
    mockUseCreateFloorMap.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
    mockUseFloorMapsByVenue.mockReset();
    mockUseFloorMapsByVenue.mockReturnValue({data: []});
    mockUseUpdateFloorMap.mockReset();
    mockUseUpdateFloorMap.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
    mockUseCreateEvent.mockReset();
    mockUseCreateEvent.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
    mockUseCreateUserAccount.mockReset();
    mockUseCreateUserAccount.mockImplementation(() => ({mutate: vi.fn(), isPending: false}));
    mockUseUser.mockReturnValue({data: {role: 'venue_owner'}});
    mockEnsureOwnerUserDoc.mockReset();
    mockEnsureOwnerUserDoc.mockReturnValue('present' as const);
    mockUseEnsureOwnerUserDoc.mockReset();
    mockUseEnsureOwnerUserDoc.mockReturnValue(mockEnsureOwnerUserDoc);
    vi.mocked(useNavigate).mockReturnValue(mockNavigate);
    mockNavigate.mockClear();
    // Reset venue state between tests
    store.dispatch(setCompletedSteps([]));
    store.dispatch({type: 'venue/setHasVenues', payload: null});
    store.dispatch(logout());
}

describe('VenuesOnboardingPage', () => {
    beforeEach(() => {
        resetPageTestState();
        // Desktop is the default viewport so the entire pre-existing suite
        // exercises the byte-identical desktop branch.
        mockDesktopViewport();
    });

    afterEach(() => {
        window.matchMedia = originalMatchMedia;
    });

    // The rules refuse both to a new owner without a profile, and every refused read covers the page with "Access denied".
    test('reads the roles and floors of a new owner only once their profile exists', () => {
        mockUseUser.mockReturnValue({data: null} as never);
        const {unmount} = renderOnboardingWithFirstStepDone([makeVenue('v1', 'Alpha')]);

        expect(mockUseRoles).toHaveBeenCalled();
        expect(mockUseRoles).not.toHaveBeenCalledWith('user-1');
        expect(mockUseFloorMapsByVenue).not.toHaveBeenCalledWith('v1', 'org-1');
        // The event form reads the floors itself.
        expect(mockEventFormDialog).not.toHaveBeenCalled();
        unmount();

        mockUseUser.mockReturnValue({data: {role: 'venue_owner'}});
        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Alpha')]);

        expect(mockUseRoles).toHaveBeenLastCalledWith('user-1');
        expect(mockUseFloorMapsByVenue).toHaveBeenLastCalledWith('v1', 'org-1');
        expect(mockEventFormDialog).toHaveBeenCalled();
    });

    // ── Loading / error states ──

    test('renders the empty-state loading skeleton while venues load', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            error: null,
            refetch: vi.fn(),
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        // isEmpty variant shows loading spinner
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        expect(container.querySelector('table')).toBeNull();
    });

    test('renders error state and refetches when Retry is clicked', () => {
        const refetch = vi.fn();
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: false,
            error: new Error('Failed to load'),
            refetch,
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        renderComponent();

        expect(screen.getByText('Error loading venues')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /^Retry$/i}));

        expect(refetch).toHaveBeenCalledTimes(1);
    });

    test('delegates owner bootstrap to the shared hook when venues are present', () => {
        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Club A')]);

        expect(mockUseEnsureOwnerUserDoc).toHaveBeenCalledWith(mockUser);
        expect(mockEnsureOwnerUserDoc).toHaveBeenCalledTimes(1);
    });

    // ── Completion watcher ──

    test('deep link with all four steps completed navigates to /venues immediately on mount', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3, 4]);

        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    // Go-to-Venues = explicit skip: clicking the tip-panel CTA force-completes
    // every remaining step so the /venues guard admits the user on arrival.
    test('Go to Venues click dispatches setCompletedSteps([1, 2, 3, 4]) and shows the loader while the watcher navigates', () => {
        // CTA unlocks only once the first two steps are completed
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        const goButton = screen.getByRole('button', {name: /Go to Venues/i});

        fireEvent.click(goButton);

        // Force-completion landed in the persisted slice
        expect(selectCompletedSteps(store.getState())).toEqual([1, 2, 3, 4]);

        // Leaving → the whole page swaps to a loader (no Tip card or h1 during exit)
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText(/Tip: Complete first two steps/)).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', {level: 1})).not.toBeInTheDocument();

        // Navigation is owned solely by the completion watcher (replace)
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    // ── View Venue wiring (completed step-1 card) ──

    test('clicking View Venue on a completed card opens the dialog in edit mode with the first venue', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        // Step 1 completed → its card shows the View Venue action while onboarding is open
        renderOnboardingWithCompletedSteps(venues, [1]);

        const viewVenueButtons = screen.getAllByRole('button', {name: /^View Venue$/i});
        expect(viewVenueButtons.length).toBeGreaterThan(0);

        fireEvent.click(viewVenueButtons[0]);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        // First venue A-Z (Club A) passed for edit mode, with delete capability enabled
        expect(dialogProps.venue).toEqual(venues[0]);
        expect(dialogProps.onDelete).toBeDefined();
    });

    test('clicking View Venue with no venues opens the dialog in create mode without a venue', () => {
        renderOnboardingWithCompletedSteps([], [1]);

        const viewVenueButton = screen.getByRole('button', {name: /^View Venue$/i});

        fireEvent.click(viewVenueButton);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        expect(dialogProps.venue).toBeUndefined();
        expect(dialogProps.onDelete).toBeUndefined();
    });

    // ── Onboarding step 2 — opens the create-floor-map dialog (same as /floor-maps 'Add Floor') ──

    test('clicking Start step on step 2 opens the create-floor-map dialog without completing the step', () => {
        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Club A')]);

        const startButtons = screen.getAllByRole('button', {name: /^Start step$/i});
        expect(startButtons.length).toBe(1);

        fireEvent.click(startButtons[0]);

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        expect(floorDialogProps.submitError).toBeNull();
        // Step must NOT be completed by merely opening the dialog
        expect(selectCompletedSteps(store.getState())).not.toContain(2);

        // Closing through the dialog's own callback keeps step 2 untouched
        act(() => {
            floorDialogProps.onClose();
        });

        expect(getLastFloorDialogProps().open).toBe(false);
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

    test('floor submit without a signed-in user fires no mutation', () => {
        const floorMutate = vi.fn();
        mockUseCreateFloorMap.mockReturnValue({mutate: floorMutate, isPending: false});

        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Club A')]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            store.dispatch(logout());
        });

        act(() => {
            getLastFloorDialogProps().onSubmit({
                name: 'Main Floor',
                canvasWidth: 900,
                canvasHeight: 1300,
                gridStep: 24,
                backgroundColor: '#333333',
            });
        });

        expect(floorMutate).not.toHaveBeenCalled();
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

        // Closing through the dialog's own callback keeps step 4 untouched
        act(() => {
            eventDialogProps.onClose();
        });

        expect(getLastEventDialogProps().open).toBe(false);
        expect(selectCompletedSteps(store.getState())).not.toContain(4);
    });

    test('event dialog is scoped to the first venue via the venueId prop', () => {
        renderOnboardingWithCompletedSteps(
            [makeVenue('v1', 'Club A'), makeVenue('v2', 'Dining Hall')],
            [1, 2, 3]
        );

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        expect(getLastEventDialogProps().venueId).toBe('v1');
    });

    test('with no venue starting step 4 keeps the event dialog closed and submits fire no mutation', () => {
        const createMutate = vi.fn();
        mockUseCreateEvent.mockReturnValue({mutate: createMutate, isPending: false});

        renderOnboardingWithCompletedSteps([], [1, 2, 3]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        expect(getLastEventDialogProps().open).toBe(false);

        act(() => {
            getLastEventDialogProps().onSubmit(launchNight);
        });

        expect(createMutate).not.toHaveBeenCalled();
    });

    test('submitting valid event data completes step 4, swaps to the leaving loader, and the completion watcher navigates to /venues', () => {
        const createMutate = vi.fn();
        mockUseCreateEvent.mockReturnValue({mutate: createMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const onSubmit = getLastEventDialogProps().onSubmit;

        expect(onSubmit).toEqual(expect.any(Function));

        act(() => {
            onSubmit(launchNight);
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

        // Success completes step 4 AND swaps to the leaving loader (no all-set flash),
        // flipping isOnboardingComplete so the mounted watcher navigates replace.
        expect(selectCompletedSteps(store.getState())).toContain(4);

        // Leaving → the whole page swaps to a loader (no onboarding heading during exit)
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('heading', {level: 1})).not.toBeInTheDocument();

        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('event creation error keeps dialog open with submitError', () => {
        const createMutate = vi.fn();
        mockUseCreateEvent.mockReturnValue({mutate: createMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            getLastEventDialogProps().onSubmit(launchNight);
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

    test('clicking Skip for now on card 4 completes the step and shows the loader while the watcher navigates', () => {
        // Seed 3/4: at 4/4 the watcher routes away, so card 4 (and its Skip)
        // only exists while one step is still outstanding
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        const skipButtons = screen.getAllByRole('button', {name: /^Skip for now$/i});
        expect(skipButtons).toHaveLength(1);

        fireEvent.click(skipButtons[0]);

        // Skip completes step 4 in the slice — isOnboardingComplete flips the watcher
        expect(selectCompletedSteps(store.getState())).toContain(4);

        // Leaving → the whole page swaps to a loader (no Tip card during exit)
        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        // Navigation is owned solely by the completion watcher (replace)
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('regression: Skip on an ALREADY-completed card 4 force-completes [1,2,3,4] so the watcher always navigates (no stuck loader)', () => {
        // Seed [1, 2, 4]: card 4 is already completed and onboarding is incomplete
        // (step 3 outstanding). The old behavior dispatched completeStep(4) — a NO-OP
        // here — leaving isLeaving stuck true on a permanent loader with no escape.
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 4]);

        // Exactly one Skip — on completed card 4 (active step 3 only renders Start step)
        const skipButton = screen.getByRole('button', {name: /^Skip for now$/i});
        expect(skipButton).toBeInTheDocument();

        fireEvent.click(skipButton);

        // Skip force-completes every remaining step (same contract as Go to Venues),
        // so isOnboardingComplete always flips true → the watcher navigates.
        expect(selectCompletedSteps(store.getState())).toEqual([1, 2, 3, 4]);

        // Leaving → the whole page swaps to a loader (no onboarding content during exit)
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByRole('heading', {level: 1})).not.toBeInTheDocument();
        expect(screen.queryByText(/Tip: Complete first two steps/)).not.toBeInTheDocument();

        // Navigation is owned solely by the completion watcher (replace)
        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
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

    test.each([
        ['a team member', {role: 'staff'}],
        ['an owner whose account is turned off', {role: 'venue_owner', id: 'user-2', organizationId: 'org-1', isActive: false}],
    ])('sends %s who types the address to the dashboard', (_who, profile) => {
        mockUseUser.mockReturnValue({data: profile});

        renderOnboardingWithCompletedSteps([], [1]);

        expect(screen.queryByRole('button', {name: /Start step/i})).not.toBeInTheDocument();
        mockUseUser.mockReturnValue({data: undefined});
    });

    // ── Onboarding step 3 — staff creation via useCreateUserAccount ──

    test('clicking Start step on step 3 opens the staff dialog scoped to the sorted venues', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const staffDialogProps = getLastStaffDialogProps();

        expect(staffDialogProps.open).toBe(true);
        expect(staffDialogProps.venues).toEqual([{id: 'v1', name: 'Club A'}]);

        // Closing without submitting leaves the step incomplete
        act(() => {
            staffDialogProps.onClose();
        });

        expect(getLastStaffDialogProps().open).toBe(false);
        expect(selectCompletedSteps(store.getState())).not.toContain(3);
    });

    test('submitting valid staff data creates the user and completes step 3 on success', () => {
        const createUserMutate = vi.fn();
        mockUseCreateUserAccount.mockReturnValue({mutate: createUserMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const input: CreateStaffInput = {
            firstName: 'Jane',
            lastName: 'Doe',
            email: 'jane.doe@luminus.org',
            password: 'secret123',
            phoneNumber: '+43 660 1234567',
            role: 'manager',
            venueIds: ['v1'],
            isActive: true,
        };

        act(() => {
            getLastStaffDialogProps().onSubmit(input);
        });

        // Mirrors handleCreateStaff mapping: org = user uid, role passthrough, venueIds passthrough,
        // isActive passthrough (must NOT be dropped — see services/users.ts default)
        expect(createUserMutate).toHaveBeenCalledTimes(1);
        expect(createUserMutate).toHaveBeenCalledWith(
            {
                data: {
                    organizationId: 'user-1',
                    firstName: 'Jane',
                    lastName: 'Doe',
                    email: 'jane.doe@luminus.org',
                    phoneNumber: '+43 660 1234567',
                    role: 'manager',
                    venueIds: ['v1'],
                    isActive: true,
                },
                password: 'secret123',
            },
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );

        expect(selectCompletedSteps(store.getState())).not.toContain(3);

        act(() => {
            (createUserMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(selectCompletedSteps(store.getState())).toContain(3);
        expect(getLastStaffDialogProps().open).toBe(false);
    });

    test('staff creation passes isActive through to CreateAppUserInput (false preserved)', () => {
        const createUserMutate = vi.fn();
        mockUseCreateUserAccount.mockReturnValue({mutate: createUserMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            getLastStaffDialogProps().onSubmit({
                firstName: 'Jane',
                lastName: 'Doe',
                email: 'jane.doe@luminus.org',
                phoneNumber: null,
                password: 'secret123',
                role: 'manager',
                venueIds: ['v1'],
                isActive: false,
            });
        });

        // isActive=false must be forwarded — otherwise service default would silently flip to true
        expect(createUserMutate).toHaveBeenCalledWith(
            {data: expect.objectContaining({isActive: false}), password: 'secret123'},
            expect.any(Object)
        );
    });

    test('staff creation error opens the shared error dialog with the mapped message', () => {
        const createUserMutate = vi.fn();
        mockUseCreateUserAccount.mockReturnValue({mutate: createUserMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            getLastStaffDialogProps().onSubmit({
                firstName: 'Jane',
                lastName: 'Doe',
                email: 'jane.doe@luminus.org',
                phoneNumber: null,
                password: 'secret123',
                role: 'manager',
                venueIds: ['v1'],
                isActive: true,
            });
        });

        act(() => {
            (createUserMutate.mock.calls[0][1] as MutateOptions).onError?.(new Error('Firestore write failed'));
        });

        const errorDialogProps = getLastErrorDialogProps();

        expect(errorDialogProps.open).toBe(true);
        expect(errorDialogProps.message).toBe('Firestore write failed');
        expect(selectCompletedSteps(store.getState())).not.toContain(3);
        // Staff dialog stays open underneath the error overlay
        expect(getLastStaffDialogProps().open).toBe(true);
    });

    test('error dialog cancel closes it and Back-to-page navigates to /', () => {
        const createUserMutate = vi.fn();
        mockUseCreateUserAccount.mockReturnValue({mutate: createUserMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            getLastStaffDialogProps().onSubmit({
                firstName: 'Jane',
                lastName: 'Doe',
                email: 'jane.doe@luminus.org',
                phoneNumber: null,
                password: 'secret123',
                role: 'manager',
                venueIds: ['v1'],
                isActive: true,
            });
        });

        act(() => {
            (createUserMutate.mock.calls[0][1] as MutateOptions).onError?.(new Error('boom'));
        });

        act(() => {
            getLastErrorDialogProps().onCancel?.();
        });

        expect(getLastErrorDialogProps().open).toBe(false);

        act(() => {
            getLastErrorDialogProps().onBackToPage();
        });

        expect(mockNavigate).toHaveBeenCalledWith('/');
        expect(getLastErrorDialogProps().open).toBe(false);
    });

    test('staff submit without a signed-in user fires no mutation', () => {
        const createUserMutate = vi.fn();
        mockUseCreateUserAccount.mockReturnValue({mutate: createUserMutate, isPending: false});

        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        act(() => {
            store.dispatch(logout());
        });

        act(() => {
            getLastStaffDialogProps().onSubmit({
                firstName: 'Jane',
                lastName: 'Doe',
                email: 'jane.doe@luminus.org',
                phoneNumber: null,
                password: 'secret123',
                role: 'manager',
                venueIds: ['v1'],
                isActive: true,
            });
        });

        expect(createUserMutate).not.toHaveBeenCalled();
        expect(selectCompletedSteps(store.getState())).not.toContain(3);
    });
});

describe('VenuesOnboardingPage (mobile)', () => {
    beforeEach(() => {
        resetPageTestState();
        mockMobileViewport();
    });

    test('renders a single wizard card and step-2 Start step opens the floor dialog', () => {
        renderOnboardingWithFirstStepDone([makeVenue('v1', 'Club A')]);

        // Only the active step 2 card is present — the step-1 card is gone
        expect(screen.getByText('Design your floor layout')).toBeInTheDocument();
        expect(screen.queryByText('Create your first Venue')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const floorDialogProps = getLastFloorDialogProps();

        expect(floorDialogProps.open).toBe(true);
        expect(selectCompletedSteps(store.getState())).not.toContain(2);
    });

    test('mobile step-4 Start step opens the event dialog; Skip completes the step and shows the loader while the watcher navigates', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2, 3]);

        expect(screen.getByText('Schedule your first event')).toBeInTheDocument();
        expect(screen.queryByText('Create your first Venue')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /^Start step$/i}));

        const eventDialogProps = getLastEventDialogProps();

        expect(eventDialogProps.open).toBe(true);
        expect(mockNavigate).not.toHaveBeenCalledWith('/venues');

        act(() => {
            eventDialogProps.onClose();
        });

        fireEvent.click(screen.getByRole('button', {name: /^Skip for now$/i}));

        expect(selectCompletedSteps(store.getState())).toContain(4);

        // Leaving → the whole page swaps to a loader during exit
        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        // Navigation is owned solely by the completion watcher (replace)
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('mobile all-complete Go to Venues dispatches setCompletedSteps([1,2,3,4]) and shows the loader while the watcher navigates', () => {
        renderOnboardingWithCompletedSteps([makeVenue('v1', 'Club A')], [1, 2]);

        expect(screen.getByLabelText('Onboarding step progress')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', {name: /Go to Venues/i}));

        expect(selectCompletedSteps(store.getState())).toEqual([1, 2, 3, 4]);

        // Leaving → the whole page swaps to a loader (no Tip card during exit)
        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        // Navigation is owned solely by the completion watcher (replace)
        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });
});
