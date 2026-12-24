import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as eventService from '@/services/events';
import {FirestoreServiceError} from '@/services/errors';
import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';
import {eventKeys, eventFloorMapKeys} from '@/hooks/queryKeys';
import {useEventVisibilityRole} from '@/hooks/useEventVisibility';
import {filterEventForRole, filterEventsForRole} from '@/utils/eventVisibility';

/**
 * Fetches a single event by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `eventId` is `undefined` or `null`.
 */
export function useEvent(eventId: string | undefined | null): UseQueryResult<Event | null, FirestoreServiceError> {
    const {role, isResolved} = useEventVisibilityRole();

    return useQuery<Event | null, FirestoreServiceError>({
        queryKey: eventKeys.detail(eventId!),
        queryFn: () => eventService.getEvent(eventId!),
        enabled: !!eventId && isResolved,
        select: (event) => filterEventForRole(event, role),
    });
}

/**
 * Fetches all events for a given venue.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate event
 * reads on `resource.data.organizationId`, so list queries must constrain it
 * or Firestore denies the query. Taken from the active venue's
 * `organizationId`.
 *
 * Returns an empty array when no events are found.
 * Disabled when `venueId` or `organizationId` is `undefined` / `null`.
 *
 * `options.refetchInterval` enables polling for live views (e.g. the dashboard).
 */
export function useEventsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null,
    options?: {refetchInterval?: number; includeDraftEvents?: boolean}
): UseQueryResult<Event[], FirestoreServiceError> {
    const {role, isResolved} = useEventVisibilityRole();

    return useQuery<Event[], FirestoreServiceError>({
        queryKey: eventKeys.byVenue(venueId!, organizationId!),
        queryFn: () => eventService.getEventsByVenue(venueId!, organizationId!),
        enabled: !!venueId && !!organizationId && isResolved,
        refetchInterval: options?.refetchInterval,
        select: (events) => filterEventsForRole(
            events,
            role,
            options?.includeDraftEvents ? 'events-upcoming' : 'default'
        ),
    });
}

/**
 * Fetches all events for a given organization.
 *
 * Returns an empty array when no events are found.
 * Disabled when `orgId` is `undefined` or `null`.
 */
export function useEventsByOrganization(orgId: string | undefined | null): UseQueryResult<Event[], FirestoreServiceError> {
    const {role, isResolved} = useEventVisibilityRole();

    return useQuery<Event[], FirestoreServiceError>({
        queryKey: eventKeys.byOrganization(orgId!),
        queryFn: () => eventService.getEventsByOrganization(orgId!),
        enabled: !!orgId && isResolved,
        select: (events) => filterEventsForRole(events, role),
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
 * Deletes an event by ID.
 *
 * Invalidates all event queries on success.
 */
export function useDeleteEvent(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (eventId: string) => eventService.deleteEvent(eventId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: eventKeys.all});
        },
    });
}

export function useSetActiveEvent(): UseMutationResult<void, FirestoreServiceError, {venueId: string; eventId: string}> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, {venueId: string; eventId: string}>({
        mutationFn: (params: {venueId: string; eventId: string}) =>
            eventService.setActiveEvent(params.venueId, params.eventId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: eventKeys.all});
        },
    });
}
