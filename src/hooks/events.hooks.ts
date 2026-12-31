import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as eventService from '@/services/events';
import {FirestoreServiceError} from '@/services/errors';
import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';
import {useLiveQuery} from '@/hooks/liveQuery';
import {operationalEventsSource} from '@/hooks/liveSources';
import {eventKeys, eventFloorMapKeys, reservationKeys} from '@/hooks/queryKeys';
import {useEventVisibility} from '@/hooks/useEventVisibility';
import {filterVisibleEvents, hideDraftEvent} from '@/utils/eventVisibility';

/**
 * Fetches a single event by ID.
 * Live: a change by anybody shows at once.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `eventId` is `undefined` or `null`.
 */
export function useEvent(eventId: string | undefined | null): UseQueryResult<Event | null, FirestoreServiceError> {
    const {isResolved} = useEventVisibility();

    return useLiveQuery<Event | null>({
        queryKey: eventKeys.detail(eventId!),
        read: () => eventService.getEvent(eventId!),
        watch: eventService.watchEvent(eventId!),
        enabled: !!eventId && isResolved,
        select: hideDraftEvent,
    });
}

/**
 * Fetches all events for a given venue.
 * Live: a change by anybody shows at once.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate event
 * reads on `resource.data.organizationId`, so list queries must constrain it
 * or Firestore denies the query. Taken from the active venue's
 * `organizationId`.
 *
 * Returns an empty array when no events are found.
 * Disabled when `venueId` or `organizationId` is `undefined` / `null`.
 */
export function useEventsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null,
    options?: {includeDraftEvents?: boolean}
): UseQueryResult<Event[], FirestoreServiceError> {
    const {hidesDrafts, isResolved} = useEventVisibility();

    return useLiveQuery<Event[]>({
        queryKey: eventKeys.byVenue(venueId!, organizationId!),
        read: () => eventService.getEventsByVenue(venueId!, organizationId!),
        watch: eventService.watchEventsByVenue(venueId!, organizationId!),
        enabled: !!venueId && !!organizationId && isResolved,
        select: (events) => filterVisibleEvents(
            events,
            hidesDrafts,
            options?.includeDraftEvents ? 'events-upcoming' : 'default'
        ),
    });
}

/**
 * The confirmed and cancelled events of a venue: everything that decides what it does now and next.
 * Live: a change by anybody shows at once.
 *
 * Not the whole list: drafts and completed events are missing. Pages that show or look up events take `useEventsByVenue`.
 */
export function useOperationalEvents(
    venueId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<Event[], FirestoreServiceError> {
    return useLiveQuery<Event[]>({...operationalEventsSource(venueId!, organizationId!), enabled: !!venueId && !!organizationId});
}

/**
 * Fetches all events for a given organization.
 *
 * Returns an empty array when no events are found.
 * Disabled when `orgId` is `undefined` or `null`.
 */
export function useEventsByOrganization(orgId: string | undefined | null): UseQueryResult<Event[], FirestoreServiceError> {
    const {hidesDrafts, isResolved} = useEventVisibility();

    return useQuery<Event[], FirestoreServiceError>({
        queryKey: eventKeys.byOrganization(orgId!),
        queryFn: () => eventService.getEventsByOrganization(orgId!),
        enabled: !!orgId && isResolved,
        select: (events) => filterVisibleEvents(events, hidesDrafts),
    });
}

/**
 * Creates a new event with auto-generated Firestore ID.
 *
 * Returns the newly created event document ID.
 * Invalidates all event queries on success.
 */
export function useCreateEvent(): UseMutationResult<string, FirestoreServiceError, CreateEventInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateEventInput>({
        mutationFn: (data: CreateEventInput) => eventService.createEvent(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: eventKeys.all});
        },
    });
}

/**
 * Creates a new event with an EventFloorMap snapshot atomically.
 *
 * Returns the newly created event document ID.
 * Invalidates all event and event floor map queries on success.
 */
export function useCreateEventWithSnapshot(): UseMutationResult<
    string,
    FirestoreServiceError,
    {eventData: CreateEventInput; floorMapId: string}
> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, {eventData: CreateEventInput; floorMapId: string}>({
        mutationFn: ({eventData, floorMapId}) => eventService.createEventWithSnapshot(eventData, floorMapId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: eventKeys.all});
            queryClient.invalidateQueries({queryKey: eventFloorMapKeys.all});
        },
    });
}

/**
 * Updates an existing event with partial data.
 *
 * Invalidates the specific event detail query and all event queries on success.
 */
export function useUpdateEvent(): UseMutationResult<
    void,
    FirestoreServiceError,
    {eventId: string; data: UpdateEventInput}
> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {eventId: string; data: UpdateEventInput}>({
        mutationFn: ({eventId, data}) => eventService.updateEvent(eventId, data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: eventKeys.detail(variables.eventId)});

            // Waiting for the refetch keeps a form open until the page shows the new values.
            return queryClient.invalidateQueries({queryKey: eventKeys.all});
        },
    });
}

/**
 * Deletes an event with its bookings and its saved floor.
 *
 * A failed delete may have removed a part already, so the lists are read again either way.
 */
export function useDeleteEvent(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (eventId: string) => eventService.deleteEvent(eventId),
        onSettled: () => {
            [eventKeys, eventFloorMapKeys, reservationKeys].forEach(({all}) => queryClient.invalidateQueries({queryKey: all}));
        },
    });
}
