import {vi, describe, test, expect, beforeEach} from 'vitest';
import {renderHook, waitFor, act} from '@testing-library/react';

import * as reservationService from '@/services/reservations';
import {FirestoreServiceError} from '@/services/errors';
import type {Reservation, ReservationStatus} from '@/types/firestore';

import {createWrapper, createTestContext} from './testUtils';
import {
    useReservation,
    useReservationsByEvent,
    useReservationsByEventWithStatus,
    useReservationsByVenue,
    useReservationsByGuest,
    useCreateReservation,
    useCreateServiceReservation,
    useCreateReservationWithTableAssignment,
    useUpdateReservation,
    useMoveReservationToWaitingList,
    useUpdateReservationWithTableSync,
    useDeleteReservation,
} from '../reservations.hooks';
import {reservationKeys} from '../queryKeys';

/** Without a listener, so that these tests are about the plain reads. */
const refusedWatch = vi.hoisted(() => (_onValue: unknown, onRefused: () => void) => {
    onRefused();

    return () => undefined;
});

vi.mock('@/services/reservations', () => ({
    watchReservation: () => refusedWatch,
    watchReservationsByEvent: () => refusedWatch,
    watchServiceReservations: () => refusedWatch,
    watchScheduleReservations: () => refusedWatch,
    getReservation: vi.fn(),
    getReservationsByEvent: vi.fn(),
    getReservationsByEventWithStatus: vi.fn(),
    getReservationsByVenue: vi.fn(),
    getReservationsByGuest: vi.fn(),
    createReservation: vi.fn(),
    createServiceReservation: vi.fn(),
    createReservationWithTableAssignment: vi.fn(),
    updateReservation: vi.fn(),
    moveReservationToWaitingList: vi.fn(),
    updateReservationWithTableSync: vi.fn(),
    deleteReservation: vi.fn(),
}));

const mockUseEventsByVenue = vi.hoisted(() => vi.fn());
const mockUseEventsByOrganization = vi.hoisted(() => vi.fn());
const mockUseEvent = vi.hoisted(() => vi.fn());
const mockUseEventVisibility = vi.hoisted(() => vi.fn());

vi.mock('@/hooks/events.hooks', () => ({
    useEventsByVenue: (...args: unknown[]) =>
        mockUseEventsByVenue(...args) ?? {data: undefined, isLoading: false, isSuccess: true},
    useEventsByOrganization: (...args: unknown[]) =>
        mockUseEventsByOrganization(...args) ?? {data: undefined, isLoading: false, isSuccess: true},
    useEvent: (...args: unknown[]) => mockUseEvent(...args) ?? {data: undefined, isLoading: false, isSuccess: true},
}));

vi.mock('@/hooks/useEventVisibility', () => ({
    useEventVisibility: () => mockUseEventVisibility() ?? {hidesDrafts: false, isResolved: true},
}));

// ── Data fixtures ──

const mockReservation = {
    id: 'res-1',
    organizationId: 'org-1',
    venueId: 'venue-1',
    eventId: 'event-1',
    guestId: 'guest-1',
    tableId: 'table-1',
    status: 'pending' as ReservationStatus,
    guestsCount: 4,
    deposit: 50,
    depositCurrency: 'USD',
    notes: 'Window table',
    createdAt: '18/06/2026',
    updatedAt: '18/06/2026',
    createdBy: 'user-1',
} as Reservation;

const mockReservations = [
    mockReservation,
    {
        ...mockReservation,
        id: 'res-2',
        status: 'confirmed' as ReservationStatus,
        guestsCount: 2,
    },
];

// ── Query Hook Tests ──

describe('useReservation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns reservation data when service resolves', async () => {
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {result} = renderHook(() => useReservation('res-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockReservation);
        expect(reservationService.getReservation).toHaveBeenCalledWith('res-1');
    });

    test('returns null when service returns null', async () => {
        vi.mocked(reservationService.getReservation).mockResolvedValue(null);

        const {result} = renderHook(() => useReservation('nonexistent'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
    });

    test('shows loading state initially', () => {
        vi.mocked(reservationService.getReservation).mockReturnValue(new Promise(() => {}));

        const {result} = renderHook(() => useReservation('res-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(reservationService.getReservation).mockRejectedValue(testError);

        const {result} = renderHook(() => useReservation('res-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/not-found');
    });

    test('is disabled when reservationId is null', () => {
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {result} = renderHook(() => useReservation(null), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservation).not.toHaveBeenCalled();
    });

    test('is disabled when reservationId is undefined', () => {
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {result} = renderHook(() => useReservation(undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservation).not.toHaveBeenCalled();
    });
});

describe('useReservationsByEvent', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns reservations when service resolves', async () => {
        vi.mocked(reservationService.getReservationsByEvent).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockReservations);
        expect(reservationService.getReservationsByEvent).toHaveBeenCalledWith('event-1', 'org-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(reservationService.getReservationsByEvent).mockResolvedValue([]);

        const {result} = renderHook(() => useReservationsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.getReservationsByEvent).mockRejectedValue(testError);

        const {result} = renderHook(() => useReservationsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when eventId is null', () => {
        vi.mocked(reservationService.getReservationsByEvent).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByEvent(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByEvent).not.toHaveBeenCalled();
    });

    test('is disabled when eventId is undefined', () => {
        vi.mocked(reservationService.getReservationsByEvent).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByEvent('event-1', undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByEvent).not.toHaveBeenCalled();
    });
});

describe('useReservationsByEventWithStatus', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns filtered reservations when service resolves', async () => {
        vi.mocked(reservationService.getReservationsByEventWithStatus).mockResolvedValue(
            mockReservations.filter((r) => r.status === 'confirmed')
        );

        const {result} = renderHook(
            () => useReservationsByEventWithStatus('event-1', 'confirmed' as ReservationStatus, 'org-1'),
            {wrapper: createWrapper()}
        );

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(reservationService.getReservationsByEventWithStatus).toHaveBeenCalledWith(
            'event-1',
            'confirmed',
            'org-1'
        );
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.getReservationsByEventWithStatus).mockRejectedValue(testError);

        const {result} = renderHook(
            () => useReservationsByEventWithStatus('event-1', 'pending' as ReservationStatus, 'org-1'),
            {wrapper: createWrapper()}
        );

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when eventId is null', () => {
        vi.mocked(reservationService.getReservationsByEventWithStatus).mockResolvedValue([]);

        const {result} = renderHook(
            () => useReservationsByEventWithStatus(null, 'pending' as ReservationStatus, 'org-1'),
            {wrapper: createWrapper()}
        );

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByEventWithStatus).not.toHaveBeenCalled();
    });

    test('is disabled when eventId is undefined', () => {
        vi.mocked(reservationService.getReservationsByEventWithStatus).mockResolvedValue([]);

        const {result} = renderHook(
            () => useReservationsByEventWithStatus('event-1', 'pending' as ReservationStatus, undefined),
            {wrapper: createWrapper()}
        );

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByEventWithStatus).not.toHaveBeenCalled();
    });
});

describe('useReservationsByVenue', () => {
    const created = {start: '2026-06-01', end: '2026-06-30'};

    beforeEach(() => {
        vi.clearAllMocks();
        mockUseEventVisibility.mockReturnValue({hidesDrafts: false, isResolved: true});
        mockUseEventsByVenue.mockReturnValue({data: undefined, isLoading: false, isSuccess: false});
    });

    test('a year is read month by month, and a second try asks only for the months that are missing', async () => {
        const year = {start: '2025-12-15', end: '2026-12-10', timeZone: 'Europe/Paris'};
        const read = vi.mocked(reservationService.getReservationsByVenue);
        const monthsRead = () => read.mock.calls.map(([, , {start, end}]) => `${start} ${end}`);
        let isOffline = true;

        read.mockImplementation(async (_venue, _organization, {start}) => {
            if (isOffline && start === '2026-05-01') throw new FirestoreServiceError('firestore/unavailable', 'Offline');

            return [{...mockReservation, id: start}];
        });
        const {result} = renderHook(() => useReservationsByVenue('venue-1', 'org-1', year), {wrapper: createWrapper()});

        // Never a part of a year that looks like all of it.
        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.data).toBeUndefined();
        const before = monthsRead();

        isOffline = false;
        read.mockClear();
        await act(() => result.current.refetch());
        await waitFor(() => expect(result.current.data).toHaveLength(13));
        expect(monthsRead()).not.toContain('2025-12-15 2025-12-31');
        expect(monthsRead()).toContain('2026-05-01 2026-05-31');
        expect(monthsRead()).toContain('2026-12-01 2026-12-10');
        expect(new Set([...before, ...monthsRead()]).size).toBe(13);
        expect(read.mock.calls.every(([, , {timeZone}]) => timeZone === 'Europe/Paris')).toBe(true);
    });

    test('returns reservations when service resolves', async () => {
        vi.mocked(reservationService.getReservationsByVenue).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByVenue('venue-1', 'org-1', created), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockReservations);
        expect(reservationService.getReservationsByVenue).toHaveBeenCalledWith('venue-1', 'org-1', created);
    });

    test('hides reservations linked to draft events for staff', async () => {
        mockUseEventVisibility.mockReturnValue({hidesDrafts: true, isResolved: true});
        mockUseEventsByVenue.mockReturnValue({
            data: [{id: 'event-1', status: 'confirmed'}],
            isLoading: false,
            isSuccess: true,
        });
        vi.mocked(reservationService.getReservationsByVenue).mockResolvedValue([
            mockReservation,
            {...mockReservation, id: 'res-draft', eventId: 'draft-event'},
        ]);

        const {result} = renderHook(() => useReservationsByVenue('venue-1', 'org-1', created), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([mockReservation]);
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(reservationService.getReservationsByVenue).mockResolvedValue([]);

        const {result} = renderHook(() => useReservationsByVenue('venue-1', 'org-1', created), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.getReservationsByVenue).mockRejectedValue(testError);

        const {result} = renderHook(() => useReservationsByVenue('venue-1', 'org-1', created), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when venueId is null', () => {
        vi.mocked(reservationService.getReservationsByVenue).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByVenue(null, 'org-1', created), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByVenue).not.toHaveBeenCalled();
    });

    test('is disabled when venueId is undefined', () => {
        vi.mocked(reservationService.getReservationsByVenue).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByVenue('venue-1', undefined, created), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByVenue).not.toHaveBeenCalled();
    });
});

describe('useReservationsByGuest', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('returns reservations when service resolves', async () => {
        vi.mocked(reservationService.getReservationsByGuest).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByGuest('guest-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual(mockReservations);
        expect(reservationService.getReservationsByGuest).toHaveBeenCalledWith('guest-1', 'org-1');
    });

    test('returns empty array when service returns empty', async () => {
        vi.mocked(reservationService.getReservationsByGuest).mockResolvedValue([]);

        const {result} = renderHook(() => useReservationsByGuest('guest-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toEqual([]);
    });

    test('shows error state on rejection', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.getReservationsByGuest).mockRejectedValue(testError);

        const {result} = renderHook(() => useReservationsByGuest('guest-1', 'org-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });

    test('is disabled when guestId is null', () => {
        vi.mocked(reservationService.getReservationsByGuest).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByGuest(null, 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByGuest).not.toHaveBeenCalled();
    });

    test('is disabled when guestId is undefined', () => {
        vi.mocked(reservationService.getReservationsByGuest).mockResolvedValue(mockReservations);

        const {result} = renderHook(() => useReservationsByGuest('guest-1', undefined), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(false);
        expect(reservationService.getReservationsByGuest).not.toHaveBeenCalled();
    });
});

// ── Mutation Hook Tests ──

describe('useCreateReservation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters and returns ID', async () => {
        const newId = 'new-res-1';
        vi.mocked(reservationService.createReservation).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateReservation(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            eventId: 'event-1',
            guestId: 'guest-1',
            guestName: {firstName: 'John', lastName: 'Doe'},
            guestsCount: 4,
            createdBy: 'user-1',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(input);
            expect(responseId).toBe(newId);
        });

        expect(reservationService.createReservation).toHaveBeenCalledWith(input);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.createReservation).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateReservation(), {wrapper: createWrapper()});

        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            eventId: 'event-1',
            guestId: 'guest-1',
            guestName: {firstName: 'John', lastName: 'Doe'},
            guestsCount: 4,
            createdBy: 'user-1',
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
});

describe('useCreateReservationWithTableAssignment', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters (simplified input)', async () => {
        const newId = 'new-res-1';
        vi.mocked(reservationService.createReservationWithTableAssignment).mockResolvedValue(newId);

        const {result} = renderHook(() => useCreateReservationWithTableAssignment(), {wrapper: createWrapper()});

        const params: import('@/types/firestore').CreateReservationInput = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            eventId: 'event-1',
            guestId: 'guest-1',
            guestName: {firstName: 'John', lastName: 'Doe'},
            tableId: 'table-1',
            guestsCount: 4,
            createdBy: 'user-1',
        };

        await act(async () => {
            const responseId = await result.current.mutateAsync(params);
            expect(responseId).toBe(newId);
        });

        expect(reservationService.createReservationWithTableAssignment).toHaveBeenCalledWith(
            params,
        );
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/aborted', 'Aborted');
        vi.mocked(reservationService.createReservationWithTableAssignment).mockRejectedValue(testError);

        const {result} = renderHook(() => useCreateReservationWithTableAssignment(), {wrapper: createWrapper()});

        const params: import('@/types/firestore').CreateReservationInput = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            eventId: 'event-1',
            guestId: 'guest-1',
            guestName: {firstName: 'John', lastName: 'Doe'},
            tableId: 'table-1',
            guestsCount: 4,
            createdBy: 'user-1',
        };

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
        expect(result.current.error?.code).toBe('firestore/aborted');
    });
});

describe('useUpdateReservation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(reservationService.updateReservation).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateReservation(), {wrapper: createWrapper()});

        const params = {reservationId: 'res-1', data: {guestsCount: 6}};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(reservationService.updateReservation).toHaveBeenCalledWith('res-1', {guestsCount: 6});
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/not-found', 'Not found');
        vi.mocked(reservationService.updateReservation).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateReservation(), {wrapper: createWrapper()});

        const params = {reservationId: 'res-99', data: {guestsCount: 6}};

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useMoveReservationToWaitingList', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with reservationId', async () => {
        vi.mocked(reservationService.moveReservationToWaitingList).mockResolvedValue(undefined);

        const {result} = renderHook(() => useMoveReservationToWaitingList(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync({reservationId: 'res-1'});
        });

        expect(reservationService.moveReservationToWaitingList).toHaveBeenCalledWith('res-1', undefined, undefined);
    });

    test('forwards extraUpdates to the service', async () => {
        vi.mocked(reservationService.moveReservationToWaitingList).mockResolvedValue(undefined);

        const {result} = renderHook(() => useMoveReservationToWaitingList(), {wrapper: createWrapper()});

        const extraUpdates = {guestsCount: 6, notes: 'Window seat'};

        await act(async () => {
            await result.current.mutateAsync({reservationId: 'res-1', extraUpdates, seen: mockReservation as Reservation});
        });

        expect(reservationService.moveReservationToWaitingList).toHaveBeenCalledWith('res-1', extraUpdates, mockReservation);
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.moveReservationToWaitingList).mockRejectedValue(testError);

        const {result} = renderHook(() => useMoveReservationToWaitingList(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync({reservationId: 'res-1'});
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useUpdateReservationWithTableSync', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters (simplified input)', async () => {
        vi.mocked(reservationService.updateReservationWithTableSync).mockResolvedValue(undefined);

        const {result} = renderHook(() => useUpdateReservationWithTableSync(), {wrapper: createWrapper()});

        const params = {
            reservationId: 'res-1',
            status: 'checked_in' as ReservationStatus,
        };

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        expect(reservationService.updateReservationWithTableSync).toHaveBeenCalledWith(
            'res-1',
            'checked_in',
        );
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.updateReservationWithTableSync).mockRejectedValue(testError);

        const {result} = renderHook(() => useUpdateReservationWithTableSync(), {wrapper: createWrapper()});

        const params = {
            reservationId: 'res-1',
            status: 'cancelled' as ReservationStatus,
        };

        await act(async () => {
            try {
                await result.current.mutateAsync(params);
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

describe('useDeleteReservation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('calls service with correct parameters', async () => {
        vi.mocked(reservationService.deleteReservation).mockResolvedValue(undefined);

        const {result} = renderHook(() => useDeleteReservation(), {wrapper: createWrapper()});

        await act(async () => {
            await result.current.mutateAsync('res-1');
        });

        expect(reservationService.deleteReservation).toHaveBeenCalledWith('res-1');
    });

    test('propagates service error', async () => {
        const testError = new FirestoreServiceError('firestore/permission-denied', 'No permission');
        vi.mocked(reservationService.deleteReservation).mockRejectedValue(testError);

        const {result} = renderHook(() => useDeleteReservation(), {wrapper: createWrapper()});

        await act(async () => {
            try {
                await result.current.mutateAsync('res-1');
            } catch {
                // Expected
            }
        });

        await waitFor(() => {
            expect(result.current.isError).toBe(true);
        });
        expect(result.current.error).toBeInstanceOf(FirestoreServiceError);
    });
});

// ── Invalidation Tests ──

describe('mutation cache invalidation', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    test('useCreateReservation invalidates reservationKeys.all on success', async () => {
        vi.mocked(reservationService.createReservation).mockResolvedValue('new-id');
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: reservationKeys.detail('res-1'),
            queryFn: () => reservationService.getReservation('res-1'),
        });

        expect(queryClient.getQueryData(reservationKeys.detail('res-1'))).toEqual(mockReservation);

        // Run mutation
        const {result} = renderHook(() => useCreateReservation(), {wrapper: Wrapper});
        const input = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            eventId: 'event-1',
            guestId: 'guest-1',
            guestName: {firstName: 'John', lastName: 'Doe'},
            guestsCount: 4,
            createdBy: 'user-1',
        };

        await act(async () => {
            await result.current.mutateAsync(input);
        });

        const queryState = queryClient.getQueryState(reservationKeys.detail('res-1'));
        expect(queryState?.isInvalidated).toBe(true);
    });

    test('useCreateReservationWithTableAssignment invalidates reservations (no table cache)', async () => {
        vi.mocked(reservationService.createReservationWithTableAssignment).mockResolvedValue('new-id');
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);
        vi.mocked(reservationService.getReservationsByEvent).mockResolvedValue(mockReservations);

        const {queryClient, Wrapper} = createTestContext();

        // Prime reservation cache
        await queryClient.fetchQuery({
            queryKey: reservationKeys.detail('res-1'),
            queryFn: () => reservationService.getReservation('res-1'),
        });
        await queryClient.fetchQuery({
            queryKey: reservationKeys.byEvent('event-1', 'org-1'),
            queryFn: () => reservationService.getReservationsByEvent('event-1', 'org-1'),
        });

        expect(queryClient.getQueryData(reservationKeys.detail('res-1'))).toEqual(mockReservation);

        // Run mutation
        const {result} = renderHook(() => useCreateReservationWithTableAssignment(), {wrapper: Wrapper});
        const params = {
            organizationId: 'org-1',
            venueId: 'venue-1',
            eventId: 'event-1',
            guestId: 'guest-1',
            guestName: {firstName: 'John', lastName: 'Doe'},
            tableId: 'table-1',
            guestsCount: 4,
            createdBy: 'user-1',
        };

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        // Reservation detail should be invalidated (by reservationKeys.all sweep)
        const detailState = queryClient.getQueryState(reservationKeys.detail('res-1'));
        expect(detailState?.isInvalidated).toBe(true);

        // Reservation by event should be invalidated (by explicit + prefix sweep)
        const byEventState = queryClient.getQueryState(reservationKeys.byEvent('event-1', 'org-1'));
        expect(byEventState?.isInvalidated).toBe(true);
    });

    test('useUpdateReservation invalidates detail and all on success', async () => {
        vi.mocked(reservationService.updateReservation).mockResolvedValue(undefined);
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: reservationKeys.detail('res-1'),
            queryFn: () => reservationService.getReservation('res-1'),
        });

        expect(queryClient.getQueryData(reservationKeys.detail('res-1'))).toEqual(mockReservation);

        // Run mutation
        const {result} = renderHook(() => useUpdateReservation(), {wrapper: Wrapper});
        const params = {reservationId: 'res-1', data: {guestsCount: 6}};

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        const detailState = queryClient.getQueryState(reservationKeys.detail('res-1'));
        expect(detailState?.isInvalidated).toBe(true);
    });

    test('useMoveReservationToWaitingList invalidates detail and all on success', async () => {
        vi.mocked(reservationService.moveReservationToWaitingList).mockResolvedValue(undefined);
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: reservationKeys.detail('res-1'),
            queryFn: () => reservationService.getReservation('res-1'),
        });

        expect(queryClient.getQueryData(reservationKeys.detail('res-1'))).toEqual(mockReservation);

        // Run mutation
        const {result} = renderHook(() => useMoveReservationToWaitingList(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({reservationId: 'res-1'});
        });

        const detailState = queryClient.getQueryState(reservationKeys.detail('res-1'));
        expect(detailState?.isInvalidated).toBe(true);
    });

    test('useUpdateReservationWithTableSync invalidates reservations (no table cache)', async () => {
        vi.mocked(reservationService.updateReservationWithTableSync).mockResolvedValue(undefined);
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {queryClient, Wrapper} = createTestContext();

        // Prime caches
        await queryClient.fetchQuery({
            queryKey: reservationKeys.detail('res-1'),
            queryFn: () => reservationService.getReservation('res-1'),
        });

        expect(queryClient.getQueryData(reservationKeys.detail('res-1'))).toEqual(mockReservation);

        // Run mutation
        const {result} = renderHook(() => useUpdateReservationWithTableSync(), {wrapper: Wrapper});
        const params = {
            reservationId: 'res-1',
            status: 'checked_in' as ReservationStatus,
        };

        await act(async () => {
            await result.current.mutateAsync(params);
        });

        // Reservation detail invalidated
        const resDetailState = queryClient.getQueryState(reservationKeys.detail('res-1'));
        expect(resDetailState?.isInvalidated).toBe(true);
    });

    test('creating a service booking invalidates the schedule cache', async () => {
        vi.mocked(reservationService.createServiceReservation).mockResolvedValue('new-booking');
        const {queryClient, Wrapper} = createTestContext();
        const scheduleKey = reservationKeys.schedule('org-1', 'venue-1', '2026-06-10', '2026-06-10');

        queryClient.setQueryData(scheduleKey, []);
        const {result} = renderHook(() => useCreateServiceReservation(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync({
                organizationId: 'org-1', venueId: 'venue-1', guestId: 'guest-1', guestName: {firstName: 'John', lastName: 'Doe'}, tableId: 'table-1',
                status: 'confirmed', guestsCount: 2, serviceDate: '2026-06-10',
                startsAt: '2026-06-10T12:00:00Z', endsAt: '2026-06-10T13:00:00Z',
                createdBy: 'user-1', reservedBy: 'user-1',
            });
        });
        expect(queryClient.getQueryState(scheduleKey)?.isInvalidated).toBe(true);
        expect(reservationService.createServiceReservation).toHaveBeenCalledOnce();
    });

    test('useDeleteReservation invalidates reservationKeys.all on success', async () => {
        vi.mocked(reservationService.deleteReservation).mockResolvedValue(undefined);
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);

        const {queryClient, Wrapper} = createTestContext();

        // Prime the cache
        await queryClient.fetchQuery({
            queryKey: reservationKeys.detail('res-1'),
            queryFn: () => reservationService.getReservation('res-1'),
        });

        expect(queryClient.getQueryData(reservationKeys.detail('res-1'))).toEqual(mockReservation);

        // Run mutation
        const {result} = renderHook(() => useDeleteReservation(), {wrapper: Wrapper});

        await act(async () => {
            await result.current.mutateAsync('res-1');
        });

        const queryState = queryClient.getQueryState(reservationKeys.detail('res-1'));
        expect(queryState?.isInvalidated).toBe(true);
    });
});

describe('bookings of events that somebody may not see', () => {
    const hidden = (answer: object) => {
        mockUseEventVisibility.mockReturnValue({hidesDrafts: true, isResolved: true});
        mockUseEvent.mockReturnValue(answer);
    };
    const waiting = {data: undefined, isLoading: true, isSuccess: false, isError: false};
    const seen = {data: {id: 'event-1', status: 'confirmed'}, isLoading: false, isSuccess: true, isError: false};

    beforeEach(() => {
        vi.resetAllMocks();
        vi.mocked(reservationService.getReservation).mockResolvedValue(mockReservation);
        vi.mocked(reservationService.getReservationsByEvent).mockResolvedValue(mockReservations);
        vi.mocked(reservationService.getReservationsByEventWithStatus).mockResolvedValue(mockReservations);
    });

    test('one booking shows only once its event is known to be no draft', async () => {
        hidden(waiting);
        const {result, rerender} = renderHook(() => useReservation('res-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.isSuccess).toBe(true));
        expect(result.current.data).toBeNull();
        hidden({...seen, data: null});
        rerender();
        expect(result.current.data).toBeNull();
        hidden(seen);
        rerender();
        expect(result.current.data).toEqual(mockReservation);
    });

    test('a restaurant booking has no event to wait for', async () => {
        const dinner = {...mockReservation, eventId: undefined, bookingType: 'service'} as unknown as Reservation;

        hidden(waiting);
        vi.mocked(reservationService.getReservation).mockResolvedValue(dinner);
        const {result} = renderHook(() => useReservation('res-1'), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.data).toMatchObject({id: 'res-1', bookingType: 'service'}));
    });

    test('the list waits with the event, and then shows the bookings', async () => {
        hidden(waiting);
        const {result, rerender} = renderHook(() => useReservationsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        expect(result.current.isLoading).toBe(true);
        expect(reservationService.getReservationsByEvent).not.toHaveBeenCalled();
        hidden(seen);
        rerender();
        await waitFor(() => expect(result.current.data).toHaveLength(2));
    });

    test('the list fails with the event, and trying again asks for the event', async () => {
        const refetch = vi.fn();
        const error = new FirestoreServiceError('unavailable', 'No connection');

        hidden({...waiting, isLoading: false, isError: true, error, refetch});
        const {result} = renderHook(() => useReservationsByEvent('event-1', 'org-1'), {wrapper: createWrapper()});

        expect(result.current).toMatchObject({isError: true, isLoading: false, error});
        void result.current.refetch();
        expect(refetch).toHaveBeenCalledOnce();
    });

    test('a draft has no bookings for them, with and without a status', async () => {
        hidden({...seen, data: null});
        const {result} = renderHook(() => ({
            all: useReservationsByEvent('event-1', 'org-1'), pending: useReservationsByEventWithStatus('event-1', 'pending', 'org-1'),
        }), {wrapper: createWrapper()});

        await waitFor(() => expect(result.current.all.isSuccess && result.current.pending.isSuccess).toBe(true));
        expect([result.current.all.data, result.current.pending.data]).toEqual([[], []]);
    });
});

test('giving a scheduled booking its table says for which venue, so a table given meanwhile is not replaced', async () => {
    vi.mocked(reservationService.updateReservation).mockResolvedValue(undefined);
    const {result} = renderHook(() => useUpdateReservation(), {wrapper: createWrapper()});
    const assignScheduled = {organizationId: 'org-1', venueId: 'venue-1'};

    await act(() => result.current.mutateAsync({reservationId: 'res-1', data: {tableId: 'table-2'}, assignScheduled, seen: mockReservation as Reservation}));
    expect(reservationService.updateReservation).toHaveBeenCalledExactlyOnceWith('res-1', {tableId: 'table-2'}, assignScheduled, mockReservation);
});
