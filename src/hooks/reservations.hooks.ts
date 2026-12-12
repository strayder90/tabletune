import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as reservationService from '@/services/reservations';
import {FirestoreServiceError} from '@/services/errors';
import type {
    Reservation,
    CreateReservationInput,
    UpdateReservationInput,
    ReservationStatus,
    ExtraReservationUpdates,
} from '@/types/firestore';
import {reservationKeys} from '@/hooks/queryKeys';
import {useEventsByVenue, useEventsByOrganization, useEvent} from '@/hooks/events.hooks';
import {useEventVisibilityRole} from '@/hooks/useEventVisibility';
import {filterEventLinkedItemsForVisibleEvents, isDraftHiddenRole} from '@/utils/eventVisibility';

/**
 * Fetches a single reservation by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `reservationId` is `undefined` or `null`.
 */
export function useReservation(
    reservationId: string | undefined | null
): UseQueryResult<Reservation | null, FirestoreServiceError> {
    const reservationQuery = useQuery<Reservation | null, FirestoreServiceError>({
        queryKey: reservationKeys.detail(reservationId!),
        queryFn: () => reservationService.getReservation(reservationId!),
        enabled: !!reservationId,
    });
    const eventQuery = useEvent(reservationQuery.data?.eventId);
    const {role} = useEventVisibilityRole();

    if (isDraftHiddenRole(role) && (!eventQuery.isSuccess || !eventQuery.data)) {
        return {...reservationQuery, data: null} as UseQueryResult<Reservation | null, FirestoreServiceError>;
    }

    return reservationQuery;
}

/**
 * Fetches all reservations for a given event.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no reservations are found.
 * Disabled when `eventId` or `organizationId` is `undefined` / `null`.
 *
 * `options.refetchInterval` enables polling for live views (e.g. the dashboard).
 */
export function useReservationsByEvent(
    eventId: string | undefined | null,
    organizationId: string | undefined | null,
    options?: {refetchInterval?: number}
): UseQueryResult<Reservation[], FirestoreServiceError> {
    const eventQuery = useEvent(eventId);
    const {role} = useEventVisibilityRole();

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: reservationKeys.byEvent(eventId!, organizationId!),
        queryFn: () => reservationService.getReservationsByEvent(eventId!, organizationId!),
        enabled: !!eventId && !!organizationId && (!isDraftHiddenRole(role) || eventQuery.isSuccess),
        refetchInterval: options?.refetchInterval,
        select: (reservations) => (
            isDraftHiddenRole(role) && !eventQuery.data
                ? []
                : reservations
        ),
    });
}

/**
 * Fetches all reservations for a given event filtered by status.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no reservations are found.
 * Disabled when `eventId` or `organizationId` is `undefined` / `null`.
 */
export function useReservationsByEventWithStatus(
    eventId: string | undefined | null,
    status: ReservationStatus,
    organizationId: string | undefined | null
): UseQueryResult<Reservation[], FirestoreServiceError> {
    const eventQuery = useEvent(eventId);
    const {role} = useEventVisibilityRole();

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: reservationKeys.byEventWithStatus(eventId!, status, organizationId!),
        queryFn: () => reservationService.getReservationsByEventWithStatus(eventId!, status, organizationId!),
        enabled: !!eventId && !!organizationId && (!isDraftHiddenRole(role) || eventQuery.isSuccess),
        select: (reservations) => (
            isDraftHiddenRole(role) && !eventQuery.data
                ? []
                : reservations
        ),
    });
}

/**
 * Fetches all reservations for a given venue.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no reservations are found.
 * Disabled when `venueId` or `organizationId` is `undefined` / `null`.
 */
export function useReservationsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<Reservation[], FirestoreServiceError> {
    const {role} = useEventVisibilityRole();
    const eventsQuery = useEventsByVenue(venueId, organizationId);
    const visibleEventIds = new Set((eventsQuery.data ?? []).map((event) => event.id));

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: reservationKeys.byVenue(venueId!, organizationId!),
        queryFn: () => reservationService.getReservationsByVenue(venueId!, organizationId!),
        enabled: !!venueId && !!organizationId,
        select: (reservations) => {
            if (!isDraftHiddenRole(role)) return reservations;

            if (!eventsQuery.isSuccess) return [];

            return filterEventLinkedItemsForVisibleEvents(reservations, visibleEventIds);
        },
    });
}

/**
 * Fetches all reservations for a given guest profile.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no reservations are found.
 * Disabled when `guestId` or `organizationId` is `undefined` / `null`.
 */
export function useReservationsByGuest(
    guestId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<Reservation[], FirestoreServiceError> {
    const {role} = useEventVisibilityRole();
    const eventsQuery = useEventsByOrganization(organizationId);
    const visibleEventIds = new Set((eventsQuery.data ?? []).map((event) => event.id));

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: [...reservationKeys.all, 'guest', guestId!, organizationId!] as const,
        queryFn: () => reservationService.getReservationsByGuest(guestId!, organizationId!),
        enabled: !!guestId && !!organizationId,
        select: (reservations) => {
            if (!isDraftHiddenRole(role)) return reservations;

            if (!eventsQuery.isSuccess) return [];

            return filterEventLinkedItemsForVisibleEvents(reservations, visibleEventIds);
        },
    });
}

/**
 * Creates a new reservation with auto-generated Firestore ID.
 *
 * Returns the newly created reservation document ID.
 * Invalidates all reservation queries on success.
 */
export function useCreateReservation(): UseMutationResult<
    string,
    FirestoreServiceError,
    CreateReservationInput
> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateReservationInput>({
        mutationFn: (data: CreateReservationInput) =>
            reservationService.createReservation(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
        },
    });
}

/**
 * Creates a reservation and assigns a table atomically.
 *
 * Returns the newly created reservation document ID.
 * Invalidates all reservation and table queries on success.
 */
export function useCreateReservationWithTableAssignment(): UseMutationResult<
    string,
    FirestoreServiceError,
    CreateReservationInput
> {
    const queryClient = useQueryClient();

    return useMutation<
        string,
        FirestoreServiceError,
        CreateReservationInput
    >({
        mutationFn: (data: CreateReservationInput) =>
            reservationService.createReservationWithTableAssignment(data),
        onSuccess: (_newReservationId, data) => {
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
            queryClient.invalidateQueries({
                queryKey: reservationKeys.byEvent(data.eventId, data.organizationId),
            });
        },
    });
}

/**
 * Updates an existing reservation with partial data.
 *
 * Invalidates the specific reservation detail query and all reservation queries on success.
 */
export function useUpdateReservation(): UseMutationResult<
    void,
    FirestoreServiceError,
    {reservationId: string; data: UpdateReservationInput}
> {
    const queryClient = useQueryClient();

    return useMutation<
        void,
        FirestoreServiceError,
        {reservationId: string; data: UpdateReservationInput}
    >({
        mutationFn: ({reservationId, data}) =>
            reservationService.updateReservation(reservationId, data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: reservationKeys.detail(variables.reservationId),
            });
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
        },
    });
}

/**
 * Moves a reservation to the waiting list (detaches it from its table).
 *
 * Accepts optional `extraUpdates` (non-lifecycle fields) so the detach write
 * can also persist same-submit edit changes in ONE reservation update.
 *
 * Invalidates the specific reservation detail and all reservation queries on success.
 */
export function useMoveReservationToWaitingList(): UseMutationResult<
    void,
    FirestoreServiceError,
    {reservationId: string; extraUpdates?: ExtraReservationUpdates}
> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {reservationId: string; extraUpdates?: ExtraReservationUpdates}>({
        mutationFn: ({reservationId, extraUpdates}) =>
            reservationService.moveReservationToWaitingList(reservationId, extraUpdates),
        onSuccess: (_data, {reservationId}) => {
            queryClient.invalidateQueries({
                queryKey: reservationKeys.detail(reservationId),
            });
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
        },
    });
}

/**
 * Updates reservation status.
 *
 * Table status for an event is derived from reservation documents,
 * not from table document fields.
 *
 * Invalidates the specific reservation detail and all reservation queries on success.
 */
export function useUpdateReservationWithTableSync(): UseMutationResult<
    void,
    FirestoreServiceError,
    {reservationId: string; status: ReservationStatus}
> {
    const queryClient = useQueryClient();

    return useMutation<
        void,
        FirestoreServiceError,
        {reservationId: string; status: ReservationStatus}
    >({
        mutationFn: ({reservationId, status}) =>
            reservationService.updateReservationWithTableSync(reservationId, status),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({
                queryKey: reservationKeys.detail(variables.reservationId),
            });
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
        },
    });
}

/**
 * Deletes a reservation by ID.
 *
 * Invalidates all reservation queries on success.
 */
export function useDeleteReservation(): UseMutationResult<
    void,
    FirestoreServiceError,
    string
> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (reservationId: string) =>
            reservationService.deleteReservation(reservationId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
        },
    });
}
