import {act, renderHook} from '@testing-library/react';
import {Provider} from 'react-redux';
import {createElement} from 'react';
import type {ReactNode} from 'react';
import {beforeEach, describe, expect, test, vi} from 'vitest';

import type {Venue} from '@/types/firestore';
import type {CreateVenueFormValues} from '@modules/venues/forms/createVenueSchema';
import {useVenueCrudDialogs} from '@modules/venues/hooks/useVenueCrudDialogs';
import {login, logout} from '@redux/authentication/AuthenticationSlice';
import {setCompletedSteps} from '@redux/venue/VenueSlice';
import {selectCompletedSteps} from '@redux/venue/venueSelectors';
import {store} from '@redux/store';

const usersHooksMocks = vi.hoisted(() => ({
    useCreateUser: vi.fn(),
    useUser: vi.fn(),
    useUsersByOrganization: vi.fn(),
}));

const ownerBootstrapMocks = vi.hoisted(() => ({
    useEnsureOwnerUserDoc: vi.fn(),
}));

const venuesHooksMocks = vi.hoisted(() => ({
    useCreateVenue: vi.fn(),
    useCreateAssignedVenue: vi.fn(),
    useUpdateVenue: vi.fn(),
    useDeleteVenue: vi.fn(),
}));

vi.mock('@/hooks/users.hooks', () => ({
    useCreateUser: usersHooksMocks.useCreateUser,
    useUser: usersHooksMocks.useUser,
    useUsersByOrganization: usersHooksMocks.useUsersByOrganization,
}));

vi.mock('@modules/venues/hooks/useEnsureOwnerUserDoc', () => ({
    useEnsureOwnerUserDoc: ownerBootstrapMocks.useEnsureOwnerUserDoc,
}));

vi.mock('@/hooks/venues.hooks', () => ({
    useCreateVenue: venuesHooksMocks.useCreateVenue,
    useCreateAssignedVenue: venuesHooksMocks.useCreateAssignedVenue,
    useUpdateVenue: venuesHooksMocks.useUpdateVenue,
    useDeleteVenue: venuesHooksMocks.useDeleteVenue,
}));

const mockUser = {uid: 'user-1', email: 'test@example.com', name: 'Test User'};

function makeVenue(id: string): Venue {
    return {
        id,
        organizationId: 'org-1',
        name: 'Club A',
        type: 'nightclub',
        address: '123 Main St',
        ownerId: 'user-1',
        active: true,
        createdAt: '2026-06-18T10:00:00Z',
        updatedAt: '2026-06-18T10:00:00Z',
    };
}

const formValues: CreateVenueFormValues = {
    name: 'Club A',
    type: 'nightclub',
    address: '123 Main St',
    active: true,
    dayToDayBusiness: true,
};

function createWrapper() {
    return function Wrapper({children}: {children: ReactNode}): React.JSX.Element {
        return createElement(Provider, {store, children});
    };
}

interface MutateOptions {
    onSuccess?: () => void;
    onError?: (err: Error) => void;
}

describe('useVenueCrudDialogs', () => {
    let ensureOwnerUserDoc: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        store.dispatch(logout());
        store.dispatch(setCompletedSteps([]));

        usersHooksMocks.useCreateUser.mockReset();
        usersHooksMocks.useCreateUser.mockReturnValue({mutate: vi.fn(), isPending: false});

        usersHooksMocks.useUser.mockReset().mockReturnValue({data: undefined});
        usersHooksMocks.useUsersByOrganization.mockReset().mockReturnValue({data: undefined});
        venuesHooksMocks.useCreateAssignedVenue.mockReset().mockReturnValue({mutate: vi.fn(), isPending: false});

        ensureOwnerUserDoc = vi.fn(() => 'present');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReset();
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(ensureOwnerUserDoc);

        venuesHooksMocks.useCreateVenue.mockReset();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: vi.fn(), isPending: false});

        venuesHooksMocks.useUpdateVenue.mockReset();
        venuesHooksMocks.useUpdateVenue.mockReturnValue({mutate: vi.fn(), isPending: false});

        venuesHooksMocks.useDeleteVenue.mockReset();
        venuesHooksMocks.useDeleteVenue.mockReturnValue({mutate: vi.fn(), isPending: false});
    });

    function renderCrudDialogs() {
        return renderHook(() => useVenueCrudDialogs(), {wrapper: createWrapper()});
    }

    describe('created by a team member', () => {
        const submitAsManager = (orgUsers: {id: string; role: string}[] | undefined) => {
            const createOwn = vi.fn();
            const createAssigned = vi.fn();
            venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createOwn, isPending: false});
            venuesHooksMocks.useCreateAssignedVenue.mockReturnValue({mutate: createAssigned, isPending: false});
            usersHooksMocks.useUser.mockReturnValue({data: {id: 'user-1', role: 'manager', organizationId: 'owner-1'}});
            usersHooksMocks.useUsersByOrganization.mockReturnValue({data: orgUsers});
            store.dispatch(login(mockUser));
            const {result} = renderCrudDialogs();
            act(() => result.current.openCreateDialog());
            act(() => result.current.handleSubmitVenue(formValues));

            return {result, createOwn, createAssigned};
        };

        test('the venue belongs to the organization and its owner, and is assigned to the creator', () => {
            const {createOwn, createAssigned} = submitAsManager([{id: 'user-1', role: 'manager'}, {id: 'owner-1', role: 'venue_owner'}]);

            expect(createOwn).not.toHaveBeenCalled();
            expect(createAssigned).toHaveBeenCalledWith(
                {data: expect.objectContaining({ownerId: 'owner-1', organizationId: 'owner-1', name: 'Club A'}), userId: 'user-1'},
                expect.anything()
            );
        });

        test('nothing is written while the owner is unknown', () => {
            const {result, createOwn, createAssigned} = submitAsManager(undefined);

            expect(createOwn).not.toHaveBeenCalled();
            expect(createAssigned).not.toHaveBeenCalled();
            expect(result.current.submitError).toMatch(/owner could not be loaded/);
        });
    });

    test('starts with the dialog closed, no editing venue and no pending flags', () => {
        const {result} = renderCrudDialogs();

        expect(result.current.dialogOpen).toBe(false);
        expect(result.current.editingVenue).toBeUndefined();
        expect(result.current.submitError).toBeNull();
        expect(result.current.isEditMode).toBe(false);
        expect(result.current.isSubmittingVenue).toBe(false);
        expect(result.current.isDeletingVenue).toBe(false);
    });

    test('openEditDialog enters edit mode with the given venue', () => {
        const venue = makeVenue('v1');
        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(venue);
        });

        expect(result.current.dialogOpen).toBe(true);
        expect(result.current.editingVenue).toEqual(venue);
        expect(result.current.isEditMode).toBe(true);
    });

    test('openCreateDialog clears a previous edit target, resets errors and opens in create mode', () => {
        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(makeVenue('v1'));
        });

        act(() => {
            result.current.openCreateDialog();
        });

        expect(result.current.dialogOpen).toBe(true);
        expect(result.current.editingVenue).toBeUndefined();
        expect(result.current.isEditMode).toBe(false);
        expect(result.current.submitError).toBeNull();
    });

    test('handleCloseDialog closes the dialog and resets every piece of state', () => {
        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(makeVenue('v1'));
        });

        act(() => {
            result.current.handleCloseDialog();
        });

        expect(result.current.dialogOpen).toBe(false);
        expect(result.current.editingVenue).toBeUndefined();
        expect(result.current.isEditMode).toBe(false);
        expect(result.current.submitError).toBeNull();
    });

    test('submitting without a signed-in user surfaces the sign-in error and never mutates', () => {
        const createMutate = vi.fn();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        // No login dispatched → selectUser returns null
        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openCreateDialog();
        });

        act(() => {
            result.current.handleSubmitVenue(formValues);
        });

        expect(result.current.submitError).toBe('You must be signed in to create a venue.');
        expect(createMutate).not.toHaveBeenCalled();
        // Dialog stays open so the user can see the error
        expect(result.current.dialogOpen).toBe(true);
    });

    test('create success completes step 1, closes the dialog and delegates owner bootstrap', () => {
        const createMutate = vi.fn();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openCreateDialog();
        });

        act(() => {
            result.current.handleSubmitVenue(formValues);
        });

        expect(createMutate).toHaveBeenCalledTimes(1);
        expect(createMutate).toHaveBeenCalledWith(
            {
                ownerId: 'user-1',
                organizationId: 'user-1',
                name: 'Club A',
                type: 'nightclub',
                address: '123 Main St',
                active: true,
                dayToDayBusiness: true,
            },
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );

        // Step not complete until the mutation succeeds
        expect(selectCompletedSteps(store.getState())).not.toContain(1);
        expect(ensureOwnerUserDoc).not.toHaveBeenCalled();

        act(() => {
            (createMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(selectCompletedSteps(store.getState())).toContain(1);
        expect(result.current.dialogOpen).toBe(false);

        // The shared hook owns the profile read and the non-destructive write
        expect(ensureOwnerUserDoc).toHaveBeenCalledTimes(1);
        expect(['present', 'create-attempted', 'unresolved']).toContain(ensureOwnerUserDoc.mock.results[0]?.value);
        expect(ownerBootstrapMocks.useEnsureOwnerUserDoc).toHaveBeenCalledWith(mockUser);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });

    test('create success with a create-attempted status still closes the dialog without a direct user write', () => {
        const attemptedBootstrap = vi.fn(() => 'create-attempted');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(attemptedBootstrap);
        const createMutate = vi.fn();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openCreateDialog();
        });
        act(() => {
            result.current.handleSubmitVenue(formValues);
        });
        act(() => {
            (createMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(attemptedBootstrap).toHaveBeenCalledTimes(1);
        expect(result.current.dialogOpen).toBe(false);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });

    test('create success delegates the same signed-in user when the auth email is missing', () => {
        const userWithoutEmail = {uid: 'user-1', email: null, name: null};
        const createMutate = vi.fn();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        store.dispatch(login(userWithoutEmail));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openCreateDialog();
        });

        act(() => {
            result.current.handleSubmitVenue(formValues);
        });

        act(() => {
            (createMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(ownerBootstrapMocks.useEnsureOwnerUserDoc).toHaveBeenCalledWith(userWithoutEmail);
        expect(ensureOwnerUserDoc).toHaveBeenCalledTimes(1);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });

    test('create success still completes step 1 when the shared bootstrap reports an unresolved read', () => {
        const unresolvedBootstrap = vi.fn(() => 'unresolved');
        ownerBootstrapMocks.useEnsureOwnerUserDoc.mockReturnValue(unresolvedBootstrap);
        const createMutate = vi.fn();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openCreateDialog();
        });

        act(() => {
            result.current.handleSubmitVenue(formValues);
        });

        act(() => {
            (createMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(selectCompletedSteps(store.getState())).toContain(1);
        expect(result.current.dialogOpen).toBe(false);
        expect(unresolvedBootstrap).toHaveBeenCalledTimes(1);
        expect(usersHooksMocks.useCreateUser).not.toHaveBeenCalled();
    });

    test('create failure surfaces the mutation message through submitError and keeps the dialog open', () => {
        const createMutate = vi.fn();
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openCreateDialog();
        });

        act(() => {
            result.current.handleSubmitVenue(formValues);
        });

        act(() => {
            (createMutate.mock.calls[0][1] as MutateOptions).onError?.(new Error('Firestore write failed'));
        });

        expect(result.current.submitError).toBe('Firestore write failed');
        expect(result.current.dialogOpen).toBe(true);
        expect(selectCompletedSteps(store.getState())).not.toContain(1);
    });

    test('update route fires through updateVenue with the editing venue id and closes on success', () => {
        const updateMutate = vi.fn();
        const createMutate = vi.fn();
        venuesHooksMocks.useUpdateVenue.mockReturnValue({mutate: updateMutate, isPending: false});
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: createMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(makeVenue('v1'));
        });

        act(() => {
            result.current.handleSubmitVenue({...formValues, name: 'Renamed Club'});
        });

        // isEditMode routes the shared submit handler to the update mutation
        expect(updateMutate).toHaveBeenCalledTimes(1);
        expect(updateMutate).toHaveBeenCalledWith(
            {
                venueId: 'v1',
                data: {
                    name: 'Renamed Club',
                    type: 'nightclub',
                    address: '123 Main St',
                    active: true,
                    dayToDayBusiness: true,
                },
            },
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );
        expect(createMutate).not.toHaveBeenCalled();

        act(() => {
            (updateMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(result.current.dialogOpen).toBe(false);
    });

    test('update failure surfaces the mutation message through submitError and keeps the dialog open', () => {
        const updateMutate = vi.fn();
        venuesHooksMocks.useUpdateVenue.mockReturnValue({mutate: updateMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(makeVenue('v1'));
        });

        act(() => {
            result.current.handleSubmitVenue(formValues);
        });

        act(() => {
            (updateMutate.mock.calls[0][1] as MutateOptions).onError?.(new Error('Firestore write failed'));
        });

        expect(result.current.submitError).toBe('Firestore write failed');
        expect(result.current.dialogOpen).toBe(true);
    });

    test('delete success removes the venue by id and closes the dialog', () => {
        const deleteMutate = vi.fn();
        venuesHooksMocks.useDeleteVenue.mockReturnValue({mutate: deleteMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(makeVenue('v1'));
        });

        act(() => {
            result.current.handleDeleteVenue();
        });

        expect(deleteMutate).toHaveBeenCalledWith(
            'v1',
            expect.objectContaining({onSuccess: expect.any(Function), onError: expect.any(Function)})
        );

        act(() => {
            (deleteMutate.mock.calls[0][1] as MutateOptions).onSuccess?.();
        });

        expect(result.current.dialogOpen).toBe(false);
        expect(result.current.editingVenue).toBeUndefined();
    });

    test('delete failure surfaces the mutation message and keeps the dialog open', () => {
        const deleteMutate = vi.fn();
        venuesHooksMocks.useDeleteVenue.mockReturnValue({mutate: deleteMutate, isPending: false});

        store.dispatch(login(mockUser));

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.openEditDialog(makeVenue('v1'));
        });

        act(() => {
            result.current.handleDeleteVenue();
        });

        act(() => {
            (deleteMutate.mock.calls[0][1] as MutateOptions).onError?.(new Error('Firestore write failed'));
        });

        expect(result.current.submitError).toBe('Firestore write failed');
        expect(result.current.dialogOpen).toBe(true);
    });

    test('deleting without an editing venue is a guarded no-op', () => {
        const deleteMutate = vi.fn();
        venuesHooksMocks.useDeleteVenue.mockReturnValue({mutate: deleteMutate, isPending: false});

        const {result} = renderCrudDialogs();

        act(() => {
            result.current.handleDeleteVenue();
        });

        expect(deleteMutate).not.toHaveBeenCalled();
    });

    test('isSubmittingVenue and isDeletingVenue mirror the underlying pending flags', () => {
        venuesHooksMocks.useCreateVenue.mockReturnValue({mutate: vi.fn(), isPending: true});
        venuesHooksMocks.useUpdateVenue.mockReturnValue({mutate: vi.fn(), isPending: false});
        venuesHooksMocks.useDeleteVenue.mockReturnValue({mutate: vi.fn(), isPending: true});

        const {result} = renderCrudDialogs();

        expect(result.current.isSubmittingVenue).toBe(true);
        expect(result.current.isDeletingVenue).toBe(true);
    });
});
