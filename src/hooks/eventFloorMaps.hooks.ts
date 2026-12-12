import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as eventFloorMapService from '@/services/eventFloorMaps';
import {FirestoreServiceError} from '@/services/errors';
import type {EventFloorMap, CreateEventFloorMapInput} from '@/types/firestore';
import {eventFloorMapKeys} from '@/hooks/queryKeys';
import {useEvent, useEventsByVenue} from '@/hooks/events.hooks';
import {useEventVisibilityRole} from '@/hooks/useEventVisibility';
import {filterEventLinkedItemsForVisibleEvents, isDraftHiddenRole} from '@/utils/eventVisibility';

/**
 * Fetches a single event floor map snapshot by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `snapshotId` is `undefined` or `null`.
 */
export function useEventFloorMap(
    snapshotId: string | undefined | null
): UseQueryResult<EventFloorMap | null, FirestoreServiceError> {
    const snapshotQuery = useQuery<EventFloorMap | null, FirestoreServiceError>({
        queryKey: eventFloorMapKeys.detail(snapshotId!),
        queryFn: () => eventFloorMapService.getEventFloorMap(snapshotId!),
        enabled: !!snapshotId,
    });
    const eventQuery = useEvent(snapshotQuery.data?.eventId);
    const {role} = useEventVisibilityRole();

    if (isDraftHiddenRole(role) && (!eventQuery.isSuccess || !eventQuery.data)) {
        return {...snapshotQuery, data: null} as UseQueryResult<EventFloorMap | null, FirestoreServiceError>;
    }

    return snapshotQuery;
}

/**
 * Fetches all event floor map snapshots for a given event.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no snapshots are found.
 * Disabled when `eventId` or `organizationId` is `undefined` / `null`.
 */
export function useEventFloorMapsByEvent(
    eventId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<EventFloorMap[], FirestoreServiceError> {
    const eventQuery = useEvent(eventId);
    const {role} = useEventVisibilityRole();

    return useQuery<EventFloorMap[], FirestoreServiceError>({
        queryKey: eventFloorMapKeys.byEvent(eventId!, organizationId!),
        queryFn: () => eventFloorMapService.getEventFloorMapsByEvent(eventId!, organizationId!),
        enabled: !!eventId && !!organizationId && (!isDraftHiddenRole(role) || eventQuery.isSuccess),
        select: (snapshots) => (
            isDraftHiddenRole(role) && !eventQuery.data ? [] : snapshots
        ),
    });
}

/**
 * Fetches all event floor map snapshots for a given venue.
 *
 * The `organizationId` filter is MANDATORY — the security rules gate reads on
 * `resource.data.organizationId`, so list queries must constrain it or
 * Firestore denies the query.
 *
 * Returns an empty array when no snapshots are found.
 * Disabled when `venueId` or `organizationId` is `undefined` / `null`.
 */
export function useEventFloorMapsByVenue(
    venueId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<EventFloorMap[], FirestoreServiceError> {
    const {role} = useEventVisibilityRole();
    const eventsQuery = useEventsByVenue(venueId, organizationId);
    const visibleEventIds = new Set((eventsQuery.data ?? []).map((event) => event.id));

    return useQuery<EventFloorMap[], FirestoreServiceError>({
        queryKey: eventFloorMapKeys.byVenue(venueId!, organizationId!),
        queryFn: () => eventFloorMapService.getEventFloorMapsByVenue(venueId!, organizationId!),
        enabled: !!venueId && !!organizationId,
        select: (snapshots) => {
            if (!isDraftHiddenRole(role)) return snapshots;

            if (!eventsQuery.isSuccess) return [];

            return filterEventLinkedItemsForVisibleEvents(snapshots, visibleEventIds);
        },
    });
}

/**
 * Creates a new event floor map snapshot.
 *
 * Returns the newly created snapshot document ID.
 * Invalidates all event floor map queries and the by-event query on success.
 */
export function useCreateEventFloorMap(): UseMutationResult<
    string,
    FirestoreServiceError,
    CreateEventFloorMapInput
> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateEventFloorMapInput>({
        mutationFn: (data: CreateEventFloorMapInput) => eventFloorMapService.createEventFloorMap(data),
        onSuccess: (_data, variables) => {
            queryClient.invalidateQueries({queryKey: eventFloorMapKeys.all});
            queryClient.invalidateQueries({
                queryKey: eventFloorMapKeys.byEvent(variables.eventId, variables.organizationId),
            });
        },
    });
}

/**
 * Deletes an event floor map snapshot by ID.
 *
 * Invalidates all event floor map queries on success.
 */
export function useDeleteEventFloorMap(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (snapshotId: string) => eventFloorMapService.deleteEventFloorMap(snapshotId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: eventFloorMapKeys.all});
        },
    });
}
