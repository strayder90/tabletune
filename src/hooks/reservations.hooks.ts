import {useCallback, useMemo} from 'react';
import {keepPreviousData, useQueries, useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {QueryClient, UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as reservationService from '@/services/reservations';
import type {AssignScheduledScope} from '@/services/reservation-transactions';
import {withoutUnclaimedTable} from '@/services/reservation-availability';
import {FirestoreServiceError} from '@/services/errors';
import type {
    ReportBooking,
    Reservation,
    VenueDays,
    CreateReservationInput,
    UpdateReservationInput,
    ReservationStatus,
    ExtraReservationUpdates,
    ServiceReservation,
    ScheduleReservation,
    CreateServiceReservationInput,
    UpdateServiceReservationInput,
} from '@/types/firestore';
import {mapWatch} from '@/services/liveReads';
import {useLiveQuery, useLiveSources} from '@/hooks/liveQuery';
import type {LiveSource} from '@/hooks/liveQuery';
import {showingSaved} from '@/hooks/showingSaved';
import type {BookingScope} from '@/hooks/savedBookings';
import {reservationKeys} from '@/hooks/queryKeys';
import {useNow} from '@/hooks/useNow';
import {useEventsByVenue, useEventsByOrganization, useEvent, useKnownEvents} from '@/hooks/events.hooks';
import {useEventVisibility} from '@/hooks/useEventVisibility';
import {filterItemsOfVisibleEvents} from '@/utils/eventVisibility';
import {splitIntoMonths} from '@/utils/venue-time';

/** Enough to keep the connection busy, few enough that each month arrives within the time limit of a read. */
const MONTHS_AT_ONCE = 4;
const REPORT_FRESH_MS = 5 * 60_000;

interface UpdateReservationVariables {
    reservationId: string;
    data: UpdateReservationInput;
    /** Set when a guest without a table is given one: refused if somebody else was faster. */
    assignScheduled?: AssignScheduledScope;
    /** The booking as the form showed it, so that what a colleague saved meanwhile is kept. */
    seen?: ScheduleReservation;
}

function invalidateReservationQueries(client: QueryClient, reservationId: string): void {
    void client.invalidateQueries({queryKey: reservationKeys.detail(reservationId)});
    void client.invalidateQueries({queryKey: reservationKeys.all});
}

const dayOf = (booking: ScheduleReservation) => booking.bookingType === 'service' ? booking.serviceDate : booking.date;

/** The bookings that `getScheduleReservations` finds, restaurant first, or only those of the restaurant. */
function onVenueDays(organizationId: string, venueId: string, from: string, through: string, kind?: 'service'): BookingScope {
    return {
        holds: (booking) => booking.organizationId === organizationId && booking.venueId === venueId &&
            (!kind || booking.bookingType === kind) && dayOf(booking) >= from && dayOf(booking) <= through,
        position: (booking) => `${booking.bookingType === 'service' ? 0 : 1} ${dayOf(booking)} ${booking.id}`,
    };
}

function ofEvent(eventId: string, organizationId: string): BookingScope {
    return {
        holds: (booking) => booking.bookingType !== 'service' && booking.eventId === eventId && booking.organizationId === organizationId,
        position: ({id}) => id,
    };
}

/**
 * Restaurant bookings of the given days. Live: a change by anybody shows at once. `keepPrevious` leaves the previous days
 * in `data`, marked by `isPlaceholderData`, while other days are loading.
 */
export function useServiceReservations(
    organizationId: string | null | undefined, venueId: string | null | undefined,
    fromServiceDate: string, throughServiceDate: string, options?: {keepPrevious: boolean}
): UseQueryResult<ServiceReservation[], FirestoreServiceError> {
    const now = useNow();

    return useLiveQuery({
        queryKey: reservationKeys.service(organizationId!, venueId!, fromServiceDate, throughServiceDate),
        read: () => reservationService.getServiceReservations(organizationId!, venueId!, fromServiceDate, throughServiceDate),
        watch: reservationService.watchServiceReservations(organizationId!, venueId!, fromServiceDate, throughServiceDate),
        bookings: onVenueDays(organizationId!, venueId!, fromServiceDate, throughServiceDate, 'service'),
        enabled: !!organizationId && !!venueId && !!fromServiceDate && !!throughServiceDate,
        placeholderData: options?.keepPrevious ? keepPreviousData : undefined,
        // A new function would be run again on every render of the page.
        select: useCallback((bookings: ServiceReservation[]) => bookings.map((booking) => withoutUnclaimedTable(booking, now)), [now]),
    });
}


/** The events that bookings belong to, each once. */
export function bookedEventIds(bookings: readonly ScheduleReservation[]): string[] {
    return [...new Set(bookings.flatMap((booking) => booking.bookingType !== 'service' && booking.eventId ? booking.eventId : []))];
}

type ScheduleContext = {kind: 'service'} | {kind: 'event'; eventId: string};

/** Where the schedule gets its bookings from: one event, the restaurant alone, or both together. */
function scheduleSource(
    organizationId: string, venueId: string, from: string, through: string, context?: ScheduleContext
): Pick<LiveSource<ScheduleReservation[]>, 'read' | 'watch' | 'bookings'> {
    if (context?.kind === 'event') {
        const isOnTheseDays = (item: Reservation) => item.venueId === venueId && item.date.slice(0, 10) >= from && item.date.slice(0, 10) <= through;
        const onTheseDays = (bookings: Reservation[]): ScheduleReservation[] => bookings.filter(isOnTheseDays);
        const {holds, position} = ofEvent(context.eventId, organizationId);

        return {
            bookings: {position, holds: (booking) => holds(booking) && isOnTheseDays(booking as Reservation)},
            read: async () => onTheseDays(await reservationService.getReservationsByEvent(context.eventId, organizationId)),
            watch: mapWatch(reservationService.watchReservationsByEvent(context.eventId, organizationId), onTheseDays),
        };
    }

    const bookings = onVenueDays(organizationId, venueId, from, through, context?.kind);

    if (context?.kind === 'service') {
        return {
            bookings,
            read: () => reservationService.getServiceReservations(organizationId, venueId, from, through),
            watch: mapWatch(reservationService.watchServiceReservations(organizationId, venueId, from, through),
                (found): ScheduleReservation[] => found),
        };
    }

    return {
        bookings,
        read: () => reservationService.getScheduleReservations(organizationId, venueId, from, through),
        watch: reservationService.watchScheduleReservations(organizationId, venueId, from, through),
    };
}

/** Service bookings plus event bookings visible to the current operator. Live: a change by anybody shows at once. */
export function useScheduleReservations(
    organizationId: string | null | undefined, venueId: string | null | undefined,
    fromServiceDate: string, throughServiceDate: string, options?: {enabled?: boolean; context?: ScheduleContext}
): UseQueryResult<ScheduleReservation[], FirestoreServiceError> {
    const {hidesDrafts} = useEventVisibility();
    const kind = options?.context?.kind;
    // Only people who don't see drafts need the events here, and a restaurant booking never belongs to one.
    const needsEvents = hidesDrafts && kind !== 'service';
    const source: LiveSource<ScheduleReservation[]> = {
        queryKey: [...reservationKeys.schedule(organizationId!, venueId!, fromServiceDate, throughServiceDate),
            kind ?? 'all', options?.context?.kind === 'event' ? options.context.eventId : null],
        ...scheduleSource(organizationId!, venueId!, fromServiceDate, throughServiceDate, options?.context),
        enabled: !!organizationId && !!venueId && !!fromServiceDate && !!throughServiceDate && options?.enabled !== false,
    };
    // The bookings name the few events to look up. A venue has years of others.
    const {data: bookings} = useLiveQuery({...source, enabled: source.enabled && needsEvents});
    const eventIds = useMemo(() => bookedEventIds(bookings ?? []), [bookings]);
    const events = useKnownEvents(needsEvents ? venueId : null, organizationId, eventIds);
    const visibleEvents = events.data;
    const now = useNow();
    const select = useCallback((all: ScheduleReservation[]) => {
        const visibleIds = new Set((visibleEvents ?? []).map((event) => event.id));

        return (!hidesDrafts ? all : all.filter(
            (booking) => booking.bookingType === 'service' || visibleIds.has(booking.eventId)
        )).map((booking) => withoutUnclaimedTable(booking, now));
    }, [hidesDrafts, visibleEvents, now]);
    const reservations = useLiveQuery({...source, select});

    if (!needsEvents || !source.enabled) return reservations;

    // Until the events are known some bookings are left out, and their tables would look free.
    return {
        ...reservations, isLoading: reservations.isLoading || events.isLoading, isError: reservations.isError || events.isError,
        refetch: () => {
            events.refetch();

            return reservations.refetch();
        },
    } as UseQueryResult<ScheduleReservation[], FirestoreServiceError>;
}

export function useCreateServiceReservation(): UseMutationResult<string, FirestoreServiceError, CreateServiceReservationInput> {
    const client = useQueryClient();

    return useMutation({
        meta: {speedName: 'Save a new booking'},
        mutationFn: (data) => showingSaved(client, () => reservationService.createServiceReservation(data)),
        onSuccess: () => { void client.invalidateQueries({queryKey: reservationKeys.all}); },
    });
}

export function useUpdateServiceReservation(): UseMutationResult<
    void, FirestoreServiceError, {reservationId: string; data: UpdateServiceReservationInput; assignScheduled?: {organizationId: string; venueId: string};
        assignExisting?: {organizationId: string; venueId: string; originalTableId: string | null}; seen?: ScheduleReservation}
> {
    const client = useQueryClient();

    return useMutation({
        meta: {speedName: 'Save a changed booking'},
        mutationFn: ({reservationId, data, assignScheduled, assignExisting, seen}) => showingSaved(client,
            () => reservationService.updateServiceReservation(reservationId, data, assignScheduled, assignExisting, seen)),
        onSuccess: (_data, {reservationId}) => invalidateReservationQueries(client, reservationId),
    });
}

export function useDeleteServiceReservation(): UseMutationResult<void, FirestoreServiceError, string> {
    return useDeleteReservation();
}

/**
 * Fetches a single reservation by ID.
 * Live: a change by anybody shows at once.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `reservationId` is `undefined` or `null`.
 */
export function useReservation(
    reservationId: string | undefined | null
): UseQueryResult<Reservation | null, FirestoreServiceError> {
    const now = useNow();
    const reservationQuery = useLiveQuery<Reservation | null>({
        queryKey: reservationKeys.detail(reservationId!),
        read: () => reservationService.getReservation(reservationId!),
        watch: reservationService.watchReservation(reservationId!),
        bookings: {holds: ({id}) => id === reservationId, position: ({id}) => id},
        enabled: !!reservationId,
        select: (reservation) => reservation && withoutUnclaimedTable<ScheduleReservation>(reservation, now) as Reservation,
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
 * Live: a change by anybody shows at once.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no reservations are found.
 * Disabled when `eventId` or `organizationId` is `undefined` / `null`.
 */
export function useReservationsByEvent(
    eventId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<Reservation[], FirestoreServiceError> {
    const eventQuery = useEvent(eventId);
    const {hidesDrafts} = useEventVisibility();
    const reservations = useLiveQuery<Reservation[]>({
        queryKey: reservationKeys.byEvent(eventId!, organizationId!),
        read: () => reservationService.getReservationsByEvent(eventId!, organizationId!),
        watch: reservationService.watchReservationsByEvent(eventId!, organizationId!),
        bookings: ofEvent(eventId!, organizationId!),
        enabled: !!eventId && !!organizationId && (!hidesDrafts || eventQuery.isSuccess),
        select: (reservations) => (
            hidesDrafts && !eventQuery.data
                ? []
                : reservations
        ),
    });

    // For people who don't see drafts the bookings wait for the event. If that fails they never come, and nothing else would say so.
    if (!hidesDrafts || !eventId || !organizationId || eventQuery.isSuccess) return reservations;

    return {
        ...reservations, isLoading: eventQuery.isLoading, isError: eventQuery.isError, error: eventQuery.error, refetch: eventQuery.refetch,
    } as unknown as UseQueryResult<Reservation[], FirestoreServiceError>;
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
    const queries = useLiveSources(eventIds.map((eventId) => ({
        queryKey: reservationKeys.byEvent(eventId, organizationId!),
        read: () => reservationService.getReservationsByEvent(eventId, organizationId!),
        watch: reservationService.watchReservationsByEvent(eventId, organizationId!),
        bookings: ofEvent(eventId, organizationId!),
        enabled: !!organizationId,
    })));

    return useQueries({queries, combine: joinBookings});
}

/**
 * Event bookings of a venue that were made on the given days.
 *
 * Disabled when `venueId`, `organizationId` or the days are missing.
 */
export function useReservationsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null,
    created: VenueDays | null
): UseQueryResult<ReportBooking[], FirestoreServiceError> {
    const client = useQueryClient();
    const {hidesDrafts} = useEventVisibility();
    const {isSuccess, data: events} = useEventsByVenue(venueId, organizationId);

    return useQuery<ReportBooking[], FirestoreServiceError>({
        queryKey: reservationKeys.byVenue(venueId!, organizationId!, created ?? {start: '', end: ''}),
        queryFn: () => readMonths(client, venueId!, organizationId!, created!),
        enabled: !!venueId && !!organizationId && !!created,
        // A new function would go through thousands of bookings on every render of the page.
        select: useCallback((bookings: ReportBooking[]) => filterItemsOfVisibleEvents(bookings, hidesDrafts, {isSuccess, data: events}),
            [hidesDrafts, isSuccess, events]),
    });
}

/**
 * Asks for a long period month by month. Each one has the time limit of a read to itself, and is kept: another period, or
 * a second try after a lost connection, asks only for the months that are missing.
 */
async function readMonths(client: QueryClient, venueId: string, organizationId: string, created: VenueDays): Promise<ReportBooking[]> {
    const months = splitIntoMonths(created);
    const bookings: ReportBooking[][] = [];

    for (let next = 0; next < months.length; next += MONTHS_AT_ONCE) {
        bookings.push(...await Promise.all(months.slice(next, next + MONTHS_AT_ONCE).map((month) => client.fetchQuery({
            queryKey: reservationKeys.byVenueMonth(venueId, organizationId, month),
            queryFn: () => reservationService.getReservationsByVenue(venueId, organizationId, month),
            staleTime: REPORT_FRESH_MS,
        }))));
    }

    return bookings.flat();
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
        meta: {speedName: 'Save a new booking'},
        mutationFn: (data: CreateReservationInput) =>
            showingSaved(queryClient, () => reservationService.createReservation(data)),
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
        meta: {speedName: 'Save a new booking'},
        mutationFn: (data: CreateReservationInput) =>
            showingSaved(queryClient, () => reservationService.createReservationWithTableAssignment(data)),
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
        meta: {speedName: 'Save a changed booking'},
        mutationFn: ({reservationId, data, assignScheduled, seen}) => showingSaved(queryClient, () => assignScheduled || seen
            ? reservationService.updateReservation(reservationId, data, assignScheduled, seen)
            : reservationService.updateReservation(reservationId, data)),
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
    {reservationId: string; extraUpdates?: ExtraReservationUpdates; seen?: ScheduleReservation}
> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {reservationId: string; extraUpdates?: ExtraReservationUpdates; seen?: ScheduleReservation}>({
        meta: {speedName: 'Free a table'},
        mutationFn: ({reservationId, extraUpdates, seen}) =>
            showingSaved(queryClient, () => reservationService.moveReservationToWaitingList(reservationId, extraUpdates, seen)),
        onSuccess: (_data, {reservationId}) => {
            invalidateReservationQueries(queryClient, reservationId);
        },
    });
}

/** Takes a booking of either kind off its table. */
export function useFreeTable(): UseMutationResult<void, FirestoreServiceError, string> {
    const client = useQueryClient();

    return useMutation({
        meta: {speedName: 'Free a table'},
        mutationFn: (reservationId) => showingSaved(client, () => reservationService.freeTable(reservationId)),
        onSuccess: (_data, reservationId) => invalidateReservationQueries(client, reservationId),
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
        meta: {speedName: 'Change the status of a booking'},
        mutationFn: ({reservationId, status}) =>
            showingSaved(queryClient, () => reservationService.updateReservationWithTableSync(reservationId, status)),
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
        meta: {speedName: 'Delete a booking'},
        mutationFn: (reservationId: string) =>
            showingSaved(queryClient, () => reservationService.deleteReservation(reservationId)),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: reservationKeys.all});
        },
    });
}
