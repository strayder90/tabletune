import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

const capturedUseQueryOptions = vi.hoisted(() => [] as unknown[]);

// Wrap useQuery to capture the options object (mock capture) while preserving
// real TanStack Query behavior for every existing test in this file.
vi.mock('@tanstack/react-query', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@tanstack/react-query')>();

    return {
        ...actual,
        useQuery: vi.fn(
            <TData, TError>(options: import('@tanstack/react-query').UseQueryOptions<TData, TError>) => {
                capturedUseQueryOptions.push(options);

                return actual.useQuery<TData, TError>(options);
            }
        ),
    };
});

// Mock the service module before any imports from the hooks
vi.mock('@/services/guests', () => ({
    getGuest: vi.fn(),
    getGuestsByOrganization: vi.fn(),
    getGuestsByIds: vi.fn(),
    getGuestByPhone: vi.fn(),
    createGuest: vi.fn(),
    findOrCreateGuest: vi.fn(),
    updateGuest: vi.fn(),
    deleteGuest: vi.fn(),
}));

import * as guestService from '@/services/guests';
import {FirestoreServiceError} from '@/services/errors';
import type {GuestProfile, GuestTag} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {
    useGuest,
    useBookingGuests,
    useGuestsByOrganization,
    useGuestByPhone,
    useCreateGuest,
    useFindOrCreateGuest,
    useUpdateGuest,
    useDeleteGuest,
} from '../guests.hooks';

// ── Data fixtures ──

const mockGuest: GuestProfile = {
    id: 'guest-1',
    organizationId: 'org-1',
    firstName: 'John',
    lastName: 'Doe',
    phoneNumber: '+1234567890',
    email: 'john@example.com',
    notes: 'VIP guest',
    tags: ['VIP'] as GuestTag[],
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
};

const mockGuests: GuestProfile[] = [
    mockGuest,
    {
        ...mockGuest,
        id: 'guest-2',
        firstName: 'Jane',
        lastName: 'Smith',
        phoneNumber: '+0987654321',
    },
];

// ── Tests ──

describe('useGuest', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns guest when service resolves', async () => {
        vi.mocked(guestService.getGuest).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuest('guest-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockGuest);
        expect(guestService.getGuest).toHaveBeenCalledWith('guest-1');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(guestService.getGuest).mockResolvedValue(null);

        const {result} = renderHook(() => useGuest('guest-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(guestService.getGuest).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useGuest('guest-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(guestService.getGuest).mockRejectedValue(testError);

        const {result} = renderHook(() => useGuest('guest-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when guestId is null', () => {
        vi.mocked(guestService.getGuest).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuest(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuest).not.toHaveBeenCalled();
    });

    test('is disabled when guestId is undefined', () => {
        vi.mocked(guestService.getGuest).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuest(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuest).not.toHaveBeenCalled();
    });
});

describe('useGuestsByOrganization', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        capturedUseQueryOptions.length = 0;
    });

    test('returns guests when service resolves', async () => {
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue(mockGuests);

        const {result} = renderHook(() => useGuestsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockGuests);
        expect(guestService.getGuestsByOrganization).toHaveBeenCalledWith('org-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue([]);

        const {result} = renderHook(() => useGuestsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows loading state initially', () => {
        vi.mocked(guestService.getGuestsByOrganization).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useGuestsByOrganization('org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(guestService.getGuestsByOrganization).mockRejectedValue(testError);

        const {result} = renderHook(() => useGuestsByOrganization('org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when orgId is null', () => {
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue(mockGuests);

        const {result} = renderHook(() => useGuestsByOrganization(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuestsByOrganization).not.toHaveBeenCalled();
    });

    test('is disabled when orgId is undefined', () => {
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue(mockGuests);

        const {result} = renderHook(() => useGuestsByOrganization(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuestsByOrganization).not.toHaveBeenCalled();
    });
});

describe('useBookingGuests', () => {
    const guest = (id: string): GuestProfile => ({...mockGuest, id});
    const bookings = (...ids: string[]) => ids.map((guestId) => ({guestId}));

    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(guestService.getGuestsByIds).mockImplementation(async (_orgId, ids) => ids.map(guest));
    });

    test('reads each guest of the bookings once and only the new one when a booking is added', async () => {
        const {result, rerender} = renderHook(({ids}) => useBookingGuests('org-1', bookings(...ids)),
            {wrapper: createWrapper(), initialProps: {ids: ['b', 'a', 'b']}});
        await waitFor(() => expect(result.current.data?.map(({id}) => id)).toEqual(['a', 'b']));
        expect(guestService.getGuestsByIds).toHaveBeenLastCalledWith('org-1', ['a', 'b']);

        rerender({ids: ['a', 'b', 'c']});
        // The names already on screen stay while the new guest is loading.
        expect(result.current.data).toHaveLength(2);
        expect(result.current.isPlaceholderData).toBe(true);
        await waitFor(() => expect(result.current.data?.map(({id}) => id)).toEqual(['a', 'b', 'c']));
        expect(guestService.getGuestsByIds).toHaveBeenLastCalledWith('org-1', ['c']);
    });

    test('reads only the changed guest again after an update', async () => {
        vi.mocked(guestService.updateGuest).mockResolvedValue(undefined);
        const {result} = renderHook(() => ({guests: useBookingGuests('org-1', bookings('a', 'b')), update: useUpdateGuest()}),
            {wrapper: createWrapper()});
        await waitFor(() => expect(result.current.guests.data).toHaveLength(2));
        vi.mocked(guestService.getGuestsByIds).mockImplementation(async (_orgId, ids) => ids.map((id) => ({...guest(id), firstName: 'Renamed'})));

        await act(async () => { await result.current.update.mutateAsync({guestId: 'a', data: {firstName: 'Renamed'}}); });

        await waitFor(() => expect(result.current.guests.data?.find(({id}) => id === 'a')?.firstName).toBe('Renamed'));
        expect(guestService.getGuestsByIds).toHaveBeenLastCalledWith('org-1', ['a']);
        expect(result.current.guests.data).toHaveLength(2);
    });

    test('reads nothing without bookings', () => {
        const {result} = renderHook(() => useBookingGuests('org-1', []), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuestsByIds).not.toHaveBeenCalled();
    });
});

describe('useGuestByPhone', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        capturedUseQueryOptions.length = 0;
    });

    test('returns guest when service resolves with match', async () => {
        vi.mocked(guestService.getGuestByPhone).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuestByPhone('org-1', '+1234567890'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockGuest);
        expect(guestService.getGuestByPhone).toHaveBeenCalledWith('org-1', '+1234567890');
    });

    test('returns null when service returns no match', async () => {
        vi.mocked(guestService.getGuestByPhone).mockResolvedValue(null);

        const {result} = renderHook(() => useGuestByPhone('org-1', '+9999999999'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(guestService.getGuestByPhone).mockRejectedValue(testError);

        const {result} = renderHook(() => useGuestByPhone('org-1', '+1234567890'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('is disabled when orgId is null', () => {
        vi.mocked(guestService.getGuestByPhone).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuestByPhone(null, '+1234567890'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuestByPhone).not.toHaveBeenCalled();
    });

    test('uses the renamed phoneNumber cache key segment', async () => {
        vi.mocked(guestService.getGuestByPhone).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuestByPhone('org-1', '+1234567890'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));

        const options = capturedUseQueryOptions[capturedUseQueryOptions.length - 1] as {
            queryKey: readonly unknown[];
        };
        expect(options.queryKey).toEqual([
            'guest_profiles',
            'organization',
            'org-1',
            'phoneNumber',
            '+1234567890',
        ]);
    });

    test.each([null, '', '   '])('is disabled when phoneNumber is %s', (phoneNumber) => {
        vi.mocked(guestService.getGuestByPhone).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuestByPhone('org-1', phoneNumber), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuestByPhone).not.toHaveBeenCalled();
    });

    test('is disabled when both params are undefined', () => {
        vi.mocked(guestService.getGuestByPhone).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useGuestByPhone(undefined, undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(guestService.getGuestByPhone).not.toHaveBeenCalled();
    });
});

describe('useCreateGuest', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-guest-1';
        vi.mocked(guestService.createGuest).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateGuest(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            firstName: 'John',
            lastName: 'Doe',
            phoneNumber: '+1234567890',
            email: 'john@example.com',
            notes: 'Some notes',
            tags: ['VIP'] as GuestTag[],
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(guestService.createGuest).toHaveBeenCalledWith(input);
    });

    test('calls service with only required fields', async () => {
        vi.mocked(guestService.createGuest).mockResolvedValue('new-guest-2');

        const {result} = renderHook(() => useCreateGuest(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            firstName: 'John',
            lastName: 'Doe',
            phoneNumber: '+1234567890',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe('new-guest-2');
        });

        expect(guestService.createGuest).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(guestService.createGuest).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateGuest(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            firstName: 'John',
            lastName: 'Doe',
            phoneNumber: '+1234567890',
        };

        await act(async () => {
            try {
                await result.current.mutateAsync(input);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('invalidates guest queries on success', async () => {
        vi.mocked(guestService.createGuest).mockResolvedValue('new-id');
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue(mockGuests);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache with a guests query
        await queryClient.fetchQuery({
            queryKey: ['guest_profiles', 'organization', 'org-1'],
            queryFn: () => guestService.getGuestsByOrganization('org-1'),
        });

        expect(queryClient.getQueryData(['guest_profiles', 'organization', 'org-1'])).toEqual(mockGuests);

        // Run mutation
        const {result} = renderHook(() => useCreateGuest(), {wrapper: Wrapper});
        const input = {
            organizationId: 'org-1',
            firstName: 'John',
            lastName: 'Doe',
            phoneNumber: '+1234567890',
        };

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        const queryState = queryClient.getQueryState(['guest_profiles', 'organization', 'org-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});

describe('useUpdateGuest', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(guestService.updateGuest).mockResolvedValue(undefined);
        vi.mocked(guestService.getGuest).mockResolvedValue(mockGuest);

        const {result} = renderHook(() => useUpdateGuest(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync({guestId: 'guest-1', data: {firstName: 'Updated'}});
        });

        expect(guestService.updateGuest).toHaveBeenCalledWith('guest-1', {firstName: 'Updated'});
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(guestService.updateGuest).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateGuest(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({guestId: 'guest-1', data: {firstName: 'Test'}});
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('invalidates detail and all queries on success', async () => {
        vi.mocked(guestService.updateGuest).mockResolvedValue(undefined);
        vi.mocked(guestService.getGuest).mockResolvedValue(mockGuest);
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue(mockGuests);

        const {queryClient, Wrapper} = createTestContext();

        // Prime caches
        await queryClient.fetchQuery({
            queryKey: ['guest_profiles', 'guest-1'],
            queryFn: () => guestService.getGuest('guest-1'),
        });
        await queryClient.fetchQuery({
            queryKey: ['guest_profiles', 'organization', 'org-1'],
            queryFn: () => guestService.getGuestsByOrganization('org-1'),
        });

        expect(queryClient.getQueryData(['guest_profiles', 'guest-1'])).toEqual(mockGuest);
        expect(queryClient.getQueryData(['guest_profiles', 'organization', 'org-1'])).toEqual(mockGuests);

        // Run mutation
        const {result} = renderHook(() => useUpdateGuest(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({guestId: 'guest-1', data: {firstName: 'Updated'}});
        });

        const detailState = queryClient.getQueryState(['guest_profiles', 'guest-1']);
        expect(detailState?.isInvalidated).toBe(true);

        const allState = queryClient.getQueryState(['guest_profiles', 'organization', 'org-1']);
        expect(allState?.isInvalidated).toBe(true);
    });
});

describe('useDeleteGuest', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with guest ID', async () => {
        vi.mocked(guestService.deleteGuest).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteGuest(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('guest-1');
        });

        expect(guestService.deleteGuest).toHaveBeenCalledWith('guest-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(guestService.deleteGuest).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteGuest(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync('guest-1');
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/permission-denied');
    });

    test('invalidates all guest queries on success', async () => {
        vi.mocked(guestService.deleteGuest).mockResolvedValue(undefined);
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue(mockGuests);

        const {queryClient, Wrapper} = createTestContext();

        // Prime cache
        await queryClient.fetchQuery({
            queryKey: ['guest_profiles', 'organization', 'org-1'],
            queryFn: () => guestService.getGuestsByOrganization('org-1'),
        });

        expect(queryClient.getQueryData(['guest_profiles', 'organization', 'org-1'])).toEqual(mockGuests);

        // Run mutation
        const {result} = renderHook(() => useDeleteGuest(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync('guest-1');
        });

        const queryState = queryClient.getQueryState(['guest_profiles', 'organization', 'org-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});

describe('useFindOrCreateGuest', () => {
    const inputData = {
        organizationId: 'org-1',
        firstName: 'John',
        lastName: 'Doe',
        phoneNumber: '+1234567890',
        email: 'john@example.com',
    };

    test('returns existing guest ID when service finds match', async () => {
        vi.mocked(guestService.findOrCreateGuest).mockResolvedValue('existing-guest-id');

        const {result} = renderHook(() => useFindOrCreateGuest(), {wrapper: createWrapper()});

        await act(async () => {
            const guestId = await result.current.mutateAsync(inputData);
            expect(guestId).toBe('existing-guest-id');
        });

        expect(guestService.findOrCreateGuest).toHaveBeenCalledWith(inputData);
    });

    test('returns new guest ID when service creates', async () => {
        vi.mocked(guestService.findOrCreateGuest).mockResolvedValue('new-guest-id');

        const {result} = renderHook(() => useFindOrCreateGuest(), {wrapper: createWrapper()});

        await act(async () => {
            const guestId = await result.current.mutateAsync(inputData);
            expect(guestId).toBe('new-guest-id');
        });
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(guestService.findOrCreateGuest).mockRejectedValue(testError);

        const {result} = renderHook(() => useFindOrCreateGuest(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync(inputData);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('invalidates all guest queries on success', async () => {
        vi.mocked(guestService.findOrCreateGuest).mockResolvedValue('guest-id');
        vi.mocked(guestService.getGuestsByOrganization).mockResolvedValue([]);

        const {queryClient, Wrapper} = createTestContext();

        // Prime cache
        await queryClient.fetchQuery({
            queryKey: ['guest_profiles', 'organization', 'org-1'],
            queryFn: () => guestService.getGuestsByOrganization('org-1'),
        });

        // Run mutation
        const {result} = renderHook(() => useFindOrCreateGuest(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync(inputData);
        });

        const queryState = queryClient.getQueryState(['guest_profiles', 'organization', 'org-1']);
        expect(queryState?.isInvalidated).toBe(true);
    });
});
