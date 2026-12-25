import {keepPreviousData, useQueries, useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as reservationService from '@/services/reservations';
import type {AssignScheduledScope} from '@/services/reservation-transactions';
import {FirestoreServiceError} from '@/services/errors';
import type {
    Reservation,
    CreateReservationInput,
    UpdateReservationInput,
    ReservationStatus,
    ExtraReservationUpdates,
    ServiceReservation,
    ScheduleReservation,
    CreateServiceReservationInput,
    UpdateServiceReservationInput,
} from '@/types/firestore';
import {reservationKeys} from '@/hooks/queryKeys';
import {useEventsByVenue, useEventsByOrganization, useEvent} from '@/hooks/events.hooks';
import {useEventVisibility} from '@/hooks/useEventVisibility';
import {filterItemsOfVisibleEvents} from '@/utils/eventVisibility';

interface UpdateReservationVariables {
    reservationId: string;
    data: UpdateReservationInput;
    /** Set when a guest without a table is given one: refused if somebody else was faster. */
    assignScheduled?: AssignScheduledScope;
}

function invalidateReservationQueries(client: QueryClient, reservationId: string): void {
    void client.invalidateQueries({queryKey: reservationKeys.detail(reservationId)});
    void client.invalidateQueries({queryKey: reservationKeys.all});
}

/**
 * Restaurant bookings of the given days. `live` keeps them up to date and leaves the previous days in `data`, marked
 * by `isPlaceholderData`, while other days are loading.
 */
export function useServiceReservations(
    organizationId: string | null | undefined, venueId: string | null | undefined,
    fromServiceDate: string, throughServiceDate: string, options?: {live: boolean}
): UseQueryResult<ServiceReservation[], FirestoreServiceError> {
    return useQuery({
        queryKey: reservationKeys.service(organizationId!, venueId!, fromServiceDate, throughServiceDate),
        queryFn: () => reservationService.getServiceReservations(organizationId!, venueId!, fromServiceDate, throughServiceDate),
        enabled: !!organizationId && !!venueId && !!fromServiceDate && !!throughServiceDate,
        ...(options?.live ? {refetchInterval: 30_000, placeholderData: keepPreviousData} : {}),
    });
}

/** Service bookings plus event bookings visible to the current operator. */
export function useScheduleReservations(
    organizationId: string | null | undefined, venueId: string | null | undefined,
    fromServiceDate: string, throughServiceDate: string, options?: {refetchInterval?: number; enabled?: boolean;
        context?: {kind: 'service'} | {kind: 'event'; eventId: string}}
): UseQueryResult<ScheduleReservation[], FirestoreServiceError> {
    const {hidesDrafts} = useEventVisibility();
    const events = useEventsByVenue(venueId, organizationId);
    const visibleIds = new Set((events.data ?? []).map((event) => event.id));

    return useQuery({
        queryKey: [...reservationKeys.schedule(organizationId!, venueId!, fromServiceDate, throughServiceDate),
            options?.context?.kind ?? 'all', options?.context?.kind === 'event' ? options.context.eventId : null],
        queryFn: async () => {
            if (options?.context?.kind === 'event') {
                const events = await reservationService.getReservationsByEvent(options.context.eventId, organizationId!);

                return events.filter((item) => item.venueId === venueId &&
                    item.date.slice(0, 10) >= fromServiceDate && item.date.slice(0, 10) <= throughServiceDate);
            }

            if (options?.context?.kind === 'service') {
                return reservationService.getServiceReservations(organizationId!, venueId!, fromServiceDate, throughServiceDate);
            }

            return reservationService.getScheduleReservations(organizationId!, venueId!, fromServiceDate, throughServiceDate);
        },
        enabled: !!organizationId && !!venueId && !!fromServiceDate && !!throughServiceDate && options?.enabled !== false,
        refetchInterval: options?.refetchInterval,
        select: (bookings) => !hidesDrafts ? bookings : bookings.filter(
            (booking) => booking.bookingType === 'service' || (events.isSuccess && visibleIds.has(booking.eventId))
        ),
    });
}

export function useCreateServiceReservation(): UseMutationResult<string, FirestoreServiceError, CreateServiceReservationInput> {
    const client = useQueryClient();

    return useMutation({
        mutationFn: reservationService.createServiceReservation,
        onSuccess: () => { void client.invalidateQueries({queryKey: reservationKeys.all}); },
    });
}

export function useUpdateServiceReservation(): UseMutationResult<
    void, FirestoreServiceError, {reservationId: string; data: UpdateServiceReservationInput; assignScheduled?: {organizationId: string; venueId: string};
        assignExisting?: {organizationId: string; venueId: string; originalTableId: string | null}}
> {
    const client = useQueryClient();

    return useMutation({
        mutationFn: ({reservationId, data, assignScheduled, assignExisting}) => reservationService.updateServiceReservation(reservationId, data, assignScheduled, assignExisting),
        onSuccess: (_data, {reservationId}) => invalidateReservationQueries(client, reservationId),
    });
}

export function useDeleteServiceReservation(): UseMutationResult<void, FirestoreServiceError, string> {
    return useDeleteReservation();
}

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
    const {hidesDrafts} = useEventVisibility();

    if ((reservationQuery.data as ScheduleReservation | null)?.bookingType !== 'service'
        && hidesDrafts && (!eventQuery.isSuccess || !eventQuery.data)) {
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
    const {hidesDrafts} = useEventVisibility();

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: reservationKeys.byEvent(eventId!, organizationId!),
        queryFn: () => reservationService.getReservationsByEvent(eventId!, organizationId!),
        enabled: !!eventId && !!organizationId && (!hidesDrafts || eventQuery.isSuccess),
        refetchInterval: options?.refetchInterval,
        select: (reservations) => (
            hidesDrafts && !eventQuery.data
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
    const {hidesDrafts} = useEventVisibility();

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: reservationKeys.byEventWithStatus(eventId!, status, organizationId!),
        queryFn: () => reservationService.getReservationsByEventWithStatus(eventId!, status, organizationId!),
        enabled: !!eventId && !!organizationId && (!hidesDrafts || eventQuery.isSuccess),
        select: (reservations) => (
            hidesDrafts && !eventQuery.data
                ? []
                : reservations
        ),
    });
}

function joinBookings(results: readonly {data?: Reservation[]}[]): Reservation[] {
    return results.flatMap(({data}) => data ?? []);
}

/** Bookings of the given events together, as far as they are loaded. Pass only events the user may see. */
export function useReservationsByEvents(eventIds: readonly string[], organizationId: string | undefined | null): Reservation[] {
    return useQueries({
        queries: eventIds.map((eventId) => ({
            queryKey: reservationKeys.byEvent(eventId, organizationId!),
            queryFn: () => reservationService.getReservationsByEvent(eventId, organizationId!),
            enabled: !!organizationId,
        })),
        combine: joinBookings,
    });
}

/**
 * Event bookings of a venue that were made on the given days.
 *
 * Disabled when `venueId`, `organizationId` or the days are missing.
 */
export function useReservationsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null,
    created: {start: string; end: string} | null
): UseQueryResult<Reservation[], FirestoreServiceError> {
    const {hidesDrafts} = useEventVisibility();
    const eventsQuery = useEventsByVenue(venueId, organizationId);

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: reservationKeys.byVenue(venueId!, organizationId!, created ?? {start: '', end: ''}),
        queryFn: () => reservationService.getReservationsByVenue(venueId!, organizationId!, created!),
        enabled: !!venueId && !!organizationId && !!created,
        select: (reservations) => filterItemsOfVisibleEvents(reservations, hidesDrafts, eventsQuery),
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
    const {hidesDrafts} = useEventVisibility();
    const eventsQuery = useEventsByOrganization(organizationId);

    return useQuery<Reservation[], FirestoreServiceError>({
        queryKey: [...reservationKeys.all, 'guest', guestId!, organizationId!] as const,
        queryFn: () => reservationService.getReservationsByGuest(guestId!, organizationId!),
        enabled: !!guestId && !!organizationId,
        select: (reservations) => filterItemsOfVisibleEvents(reservations, hidesDrafts, eventsQuery),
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
    UpdateReservationVariables
> {
    const queryClient = useQueryClient();

    return useMutation<
        void,
        FirestoreServiceError,
        UpdateReservationVariables
    >({
        mutationFn: ({reservationId, data, assignScheduled}) => assignScheduled
            ? reservationService.updateReservation(reservationId, data, assignScheduled)
            : reservationService.updateReservation(reservationId, data),
        onSuccess: (_data, variables) => {
            invalidateReservationQueries(queryClient, variables.reservationId);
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
            invalidateReservationQueries(queryClient, reservationId);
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
            invalidateReservationQueries(queryClient, variables.reservationId);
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
