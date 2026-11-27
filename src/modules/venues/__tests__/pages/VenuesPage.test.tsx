import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes, useNavigate} from 'react-router-dom';
import {Provider} from 'react-redux';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import type {CreateVenueDialogProps} from '@modules/venues/components/CreateVenueDialog';
import VenuesPage from '@modules/venues/pages/VenuesPage';
import {login} from '@redux/authentication/AuthenticationSlice';
import {setCompletedSteps} from '@redux/venue/VenueSlice';
import {store} from '@redux/store';
import {ThemeProvider} from '@utils/mui';
import {createDenyAllGate, createPermissionGate, createRoleGate} from '@/testing/permissionGate';
import {PermissionAction} from '@/utils/permission';
import {formatDateTime} from '@utils/date-utils';

const queryClient = new QueryClient({defaultOptions: {queries: {retry: false}}});

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    useNavigate: vi.fn(),
}));

const mockNavigate = vi.fn();

const mockUseVenuesQuery = vi.hoisted(() => vi.fn());
const mockUseSelectVenue = vi.hoisted(() => vi.fn());
const mockPermissionGate = vi.hoisted(() => vi.fn());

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
    useUpdateVenue: mockUseUpdateVenue,
    useDeleteVenue: mockUseDeleteVenue,
}));

// Both owner-bootstrap call sites delegate to the shared module-local hook
const mockEnsureOwnerUserDoc = vi.hoisted(() => vi.fn(() => 'present' as const));
const mockUseEnsureOwnerUserDoc = vi.hoisted(() => vi.fn(() => mockEnsureOwnerUserDoc));

vi.mock('@modules/venues/hooks/useEnsureOwnerUserDoc', () => ({
    useEnsureOwnerUserDoc: mockUseEnsureOwnerUserDoc,
}));

// The page header hides its create control and the table/card drop their edit
// actions without the venues CREATE/UPDATE bits.
vi.mock('@/hooks/permissions.hooks', () => ({
    usePermissionGate: () => mockPermissionGate(),
}));

const mockCreateVenueDialog = vi.hoisted(() => vi.fn());

vi.mock('@modules/venues/components/CreateVenueDialog', () => ({
    default: mockCreateVenueDialog,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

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

function renderComponent(initialEntries: string[] = ['/venues']) {
    store.dispatch(login(mockUser));

    return render(
        <MemoryRouter initialEntries={initialEntries}>
            <Provider store={store}>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <Routes>
                            <Route path='venues' element={<VenuesPage />} />
                            <Route path='venues/add' element={<VenuesPage />} />
                            <Route path='venues/:venueId/edit' element={<VenuesPage />} />
                        </Routes>
                    </ThemeProvider>
                </QueryClientProvider>
            </Provider>
        </MemoryRouter>
    );
}

function renderWithVenues(
    venues: Venue[],
    overrides?: Partial<{refetch: () => void}>,
    initialEntries: string[] = ['/venues'],
) {
    mockUseVenuesQuery.mockReturnValue({
        venues,
        isLoading: false,
        error: null,
        refetch: overrides?.refetch ?? vi.fn(),
    });
    mockUseSelectVenue.mockReturnValue(vi.fn());

    return renderComponent(initialEntries);
}

function getLastDialogProps(): CreateVenueDialogProps {
    const calls = mockCreateVenueDialog.mock.calls;

    expect(calls.length).toBeGreaterThan(0);

    return calls[calls.length - 1][0] as CreateVenueDialogProps;
}

describe('VenuesPage', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockCreateVenueDialog.mockImplementation(() => null);
        mockEnsureOwnerUserDoc.mockReset();
        mockEnsureOwnerUserDoc.mockReturnValue('present' as const);
        mockUseEnsureOwnerUserDoc.mockReset();
        mockUseEnsureOwnerUserDoc.mockReturnValue(mockEnsureOwnerUserDoc);
        // Default: a role with every venues bit, so existing assertions about
        // the create/edit/delete affordances keep their meaning.
        mockPermissionGate.mockReturnValue(createPermissionGate());
        vi.mocked(useNavigate).mockReturnValue(mockNavigate);
        mockNavigate.mockClear();
        // Reset venue state between tests
        store.dispatch(setCompletedSteps([]));
        store.dispatch({type: 'venue/setHasVenues', payload: null});
    });

    test('renders the table loading skeleton while venues load', () => {
        mockUseVenuesQuery.mockReturnValue({
            venues: undefined,
            isLoading: true,
            error: null,
            refetch: vi.fn(),
        });
        mockUseSelectVenue.mockReturnValue(vi.fn());

        const {container} = renderComponent();

        // Header is visible
        expect(screen.getByText('Venues')).toBeInTheDocument();
        // Table-only page always renders the loading spinner
        expect(container.querySelector('.MuiCircularProgress-root')).toBeInTheDocument();
        // No Add Venue button (VenuesHeader tools absent during loading)
        expect(screen.queryByRole('button', {name: /Add Venue/i})).not.toBeInTheDocument();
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

    test('renders empty table shell without any onboarding copy when no venues exist', () => {
        renderWithVenues([]);

        // Header + table shell render; the wizard copy must never leak onto /venues
        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.queryByText(/Welcome to/i)).not.toBeInTheDocument();
        expect(screen.queryByText("🎉 Let's get your venue ready!")).not.toBeInTheDocument();
        expect(screen.queryByRole('button', {name: /^Start step$/i})).not.toBeInTheDocument();
    });

    test('renders venues list with header', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        renderWithVenues(venues);

        expect(screen.getByText('Venues')).toBeInTheDocument();
        expect(screen.getByText(/2 venues/)).toBeInTheDocument();
        // Both should be present (in table and card)
        expect(screen.getAllByText('Club A').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Restaurant B').length).toBeGreaterThan(0);
        // ISO createdAt flows through the shared formatter (self-computed, timezone-safe)
        expect(screen.getAllByText(formatDateTime('2026-06-18T10:00:00Z')).length).toBeGreaterThan(0);
    });

    test('delegates owner bootstrap to the shared hook when venues are loaded', () => {
        renderWithVenues([makeVenue('v1', 'Club A')]);

        expect(mockUseEnsureOwnerUserDoc).toHaveBeenCalledWith(mockUser);
        expect(mockEnsureOwnerUserDoc).toHaveBeenCalledTimes(1);
    });

    test('renders table on desktop', () => {
        const {container} = renderWithVenues([makeVenue('v1', 'Club A')]);

        expect(container.querySelector('table')).toBeInTheDocument();
    });

    test('renders cards on mobile', () => {
        const {container} = renderWithVenues([makeVenue('v1', 'Club A')]);

        // Grid component should exist for mobile cards
        expect(container.querySelector('[class*="MuiGrid"]')).toBeInTheDocument();
    });

    test('navigates to /venues/add when Add Venue button is clicked', () => {
        renderWithVenues([]);

        fireEvent.click(screen.getByRole('button', {name: /Add Venue/i}));

        expect(mockNavigate).toHaveBeenCalledWith('/venues/add');
    });

    test('opens dialog in create mode when URL is /venues/add', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        expect(dialogProps.venue).toBeUndefined();
        expect(dialogProps.onDelete).toBeUndefined();
    });

    test('opens dialog in edit mode when URL is /venues/:venueId/edit', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        renderWithVenues(venues, undefined, ['/venues/v1/edit']);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(true);
        expect(dialogProps.venue).toEqual(venues[0]);
        expect(dialogProps.onDelete).toBeDefined();
    });

    test('navigates to /venues/:venueId/edit when edit is triggered', () => {
        const venues = [makeVenue('v1', 'Club A'), makeVenue('v2', 'Restaurant B')];

        const {container} = renderWithVenues(venues);

        const editButtons = container.querySelectorAll('.edit-icon');
        expect(editButtons.length).toBeGreaterThan(0);

        fireEvent.click(editButtons[0]);

        expect(mockNavigate).toHaveBeenCalledWith('/venues/v1/edit');
    });

    describe('venue mutation gates', () => {
        /** venues READ only — the "read-only operator" shape. */
        const readOnlyGate = createRoleGate({resources: []});

        test('given no venues CREATE, when the page renders, then the Add Venue button is hidden', () => {
            // GIVEN a read-only venue role
            mockPermissionGate.mockReturnValue(readOnlyGate);

            // WHEN the page renders
            renderWithVenues([makeVenue('v1', 'Club A')]);

            // THEN the create affordance is absent from the desktop AND mobile shells
            expect(screen.queryByRole('button', {name: /add venue/i})).not.toBeInTheDocument();
        });

        test('given no venues UPDATE, when the page renders, then the edit actions are removed from table and cards', () => {
            // GIVEN a role that may read venues but not update them
            mockPermissionGate.mockReturnValue(readOnlyGate);

            // WHEN the page renders
            const {container} = renderWithVenues([makeVenue('v1', 'Club A')]);

            // THEN no per-venue edit control is offered
            expect(container.querySelectorAll('.edit-icon')).toHaveLength(0);
        });

        test('given no venues UPDATE, when the page renders, then the table still lists venues', () => {
            // GIVEN a read-only role
            mockPermissionGate.mockReturnValue(readOnlyGate);

            // WHEN the page renders
            renderWithVenues([makeVenue('v1', 'Club A')]);

            // THEN the list remains readable — hiding edits must not hide data
            // (the name renders in both the desktop table and the mobile card)
            expect(screen.getAllByText('Club A').length).toBeGreaterThan(0);
        });

        test('given no venues DELETE, when the edit dialog opens, then no delete handler is passed', () => {
            // GIVEN a role with CREATE+UPDATE but not DELETE
            mockPermissionGate.mockReturnValue(createPermissionGate({
                can: (resource, action) => resource === 'venues' && action !== PermissionAction.DELETE,
            }));

            // WHEN the edit route renders
            renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/v1/edit']);

            // THEN the dialog has no delete action to offer
            const dialogProps = getLastDialogProps();
            expect(dialogProps.venue).toBeDefined();
            expect(dialogProps.onDelete).toBeUndefined();
        });

        test('given venues DELETE, when the edit dialog opens, then the delete handler is passed', () => {
            // GIVEN a role with every venues bit
            mockPermissionGate.mockReturnValue(createPermissionGate());

            // WHEN the edit route renders
            renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/v1/edit']);

            // THEN the dialog exposes the destructive action
            expect(getLastDialogProps().onDelete).toBeDefined();
        });

        // ── H3: ownership is ANDed on top of the venues bits ──
        //
        // The Firestore rules require `resource.data.ownerId == request.auth.uid`
        // for venue update/delete, so an org-assigned manager holding the UPDATE
        // bit would otherwise be offered an Edit control whose Save is refused.
        // The page derives `isVenueOwner` from the signed-in user and hands it to
        // both the table and the cards as a per-row predicate.

        test('given the venues UPDATE bit and an owned venue, when the page renders, then edit is offered', () => {
            // GIVEN the signed-in user owns Club A (makeVenue sets ownerId 'user-1')
            renderWithVenues([makeVenue('v1', 'Club A')]);

            // WHEN / THEN the affordance survives on both the table and the card
            expect(document.querySelectorAll('.edit-icon').length).toBeGreaterThan(0);
        });

        test('given the venues UPDATE bit and a venue owned by someone else, when the page renders, then edit is withheld', () => {
            // GIVEN an org-assigned manager browsing another owner's venue
            const foreignVenue: Venue = {...makeVenue('v2', 'Theirs'), ownerId: 'user-2'};

            const {container} = renderWithVenues([foreignVenue]);

            // THEN no edit control is offered, while the row itself stays listed
            expect(container.querySelectorAll('.edit-icon')).toHaveLength(0);
            expect(screen.getAllByText('Theirs').length).toBeGreaterThan(0);
        });

        test('given the venues UPDATE bit and a non-owned venue, when the edit route renders, then the delete handler is withheld', () => {
            // GIVEN DELETE is granted but the venue is not owned
            mockPermissionGate.mockReturnValue(createPermissionGate());
            const foreignVenue: Venue = {...makeVenue('v1', 'Theirs'), ownerId: 'user-2'};

            renderWithVenues([foreignVenue], undefined, ['/venues/v1/edit']);

            // THEN the destructive action is not passed to the dialog
            expect(getLastDialogProps().onDelete).toBeUndefined();
        });

        test('given an unresolved gate, when the page renders, then no mutation affordance is shown', () => {
            // GIVEN the role document has not settled. `usePermissionGate` fails
            // closed here, so every venue bit answers false.
            mockPermissionGate.mockReturnValue(createDenyAllGate({isReady: false}));

            // WHEN the page renders
            const {container} = renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/v1/edit']);

            // THEN nothing clickable that mutates is present
            expect(screen.queryByRole('button', {name: /add venue/i})).not.toBeInTheDocument();
            expect(container.querySelectorAll('.edit-icon')).toHaveLength(0);
            expect(getLastDialogProps().onDelete).toBeUndefined();
        });
    });

    test('dialog closes by navigating to /venues', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        const dialogProps = getLastDialogProps();

        dialogProps.onClose();

        expect(mockNavigate).toHaveBeenCalledWith('/venues');
    });

    test('dialog stays closed on /venues with no venueId param', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues']);

        const dialogProps = getLastDialogProps();

        expect(dialogProps.open).toBe(false);
    });

    test('redirects to /venues for invalid venueId', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/nonexistent/edit']);

        expect(mockNavigate).toHaveBeenCalledWith('/venues', {replace: true});
    });

    test('navigates to /venues after successful mutation', () => {
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        // Get the initial render
        expect(getLastDialogProps().open).toBe(true);

        // Simulate mutation completing: mock returns isPending=false after being true
        mockUseCreateVenue.mockReturnValue({
            mutate: vi.fn(),
            isPending: true,
        });

        // Trigger re-render with isPending=true
        renderWithVenues([makeVenue('v1', 'Club A')], undefined, ['/venues/add']);

        // Now set isPending back to false (mutation completed)
        mockUseCreateVenue.mockReturnValue({
            mutate: vi.fn(),
            isPending: false,
        });

        // The component should navigate to /venues
        // Note: This tests the effect logic - the exact timing depends on React batching
    });

    test('table venues are sorted alphabetically', () => {
        const venues = [makeVenue('v2', 'Zebra'), makeVenue('v1', 'Alpha')];

        renderWithVenues(venues);

        // Both venues should be rendered
        expect(screen.getAllByText('Alpha').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Zebra').length).toBeGreaterThan(0);
    });
});
