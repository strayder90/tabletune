import {useCallback, useMemo} from 'react';
import {hashKey, useQueries, useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as eventService from '@/services/events';
import {FirestoreServiceError, isFirestoreServiceError, isPermissionDeniedError} from '@/services/errors';
import type {Event, CreateEventInput, UpdateEventInput} from '@/types/firestore';
import {useLiveQuery, useLiveSources} from '@/hooks/liveQuery';
import {currentEventsSource, eventSource} from '@/hooks/liveSources';
import {eventKeys, eventFloorMapKeys, reservationKeys} from '@/hooks/queryKeys';
import {showingSaved} from '@/hooks/showingSaved';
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
        ...eventSource(eventId!),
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
 * The events of a venue from the last days on, without drafts: everything that decides what it does now and next.
 * Live: a change by anybody shows at once. All venues of the organization share one list, so another venue needs no new one.
 *
 * Older events are missing. For one that a booking or a link names take `useKnownEvents`, for the whole list `useEventsByVenue`.
 */
export function useCurrentEvents(
    venueId: string | undefined | null,
    organizationId: string | undefined | null
): UseQueryResult<Event[], FirestoreServiceError> {
    return useLiveQuery<Event[]>({
        ...currentEventsSource(organizationId!),
        enabled: !!venueId && !!organizationId,
        // A new function would be run again on every render of the page.
        select: useCallback((events: Event[]) => filterVisibleEvents(events.filter((event) => event.venueId === venueId), false), [venueId]),
    });
}

interface KnownEvents {
    /** Missing until all of them are known. */
    data: Event[] | undefined;
    isLoading: boolean;
    isError: boolean;
    error: FirestoreServiceError | null;
    refetch: () => void;
}

/** An address can name anything. What is no event, or belongs to another organization, is as good as a deleted one: asking again would not help. */
const isNoEventOfOurs = (error: Error | null) => isPermissionDeniedError(error) || (isFirestoreServiceError(error) && error.code === 'invalid-argument');

function joinEvents(results: readonly {data?: Event | null; error: Error | null}[]) {
    const relevant = results.filter(({error}) => !isNoEventOfOurs(error));

    return {
        found: relevant.flatMap(({data}) => data ?? []),
        isSettled: relevant.every(({data}) => data !== undefined),
        error: relevant.find(({error}) => error)?.error as FirestoreServiceError | undefined ?? null,
    };
}

/**
 * The current events of a venue and those with the given ids, which can be long over. Each of these is read by itself, so give only
 * the few that a link or the bookings on the screen name. Deleted events and those of another venue are left out, and so are drafts,
 * unless `withDrafts` asks for them on behalf of somebody who may see them.
 */
export function useKnownEvents(
    venueId: string | undefined | null,
    organizationId: string | undefined | null,
    ids: readonly string[],
    {withDrafts = false}: {withDrafts?: boolean} = {}
): KnownEvents {
    const client = useQueryClient();
    const {hidesDrafts, isResolved} = useEventVisibility();
    const {data: current, isLoading, error, isError, refetch} = useCurrentEvents(venueId, organizationId);
    const olderIds = current ? [...new Set(ids)].filter((id) => !current.some((event) => event.id === id)).sort() : [];
    const sources = useLiveSources(olderIds.map((id) => ({...eventSource(id), enabled: true})));
    const older = useQueries({queries: sources.map((source) => ({...source, select: withDrafts && isResolved && !hidesDrafts ? undefined : hideDraftEvent, meta: {showsRefusalItself: true}})), combine: joinEvents});
    const data = useMemo(() => current && older.isSettled
        ? [...current, ...older.found.filter((event) => event.venueId === venueId && event.organizationId === organizationId)]
        : undefined, [current, older, venueId, organizationId]);

    return {
        data,
        isLoading: isLoading || (current !== undefined && !older.isSettled && !older.error),
        isError: isError || older.error !== null,
        error: error ?? older.error,
        // Only what failed, and without a second request when the page asks for its current events as well.
        refetch: () => {
            if (isError) void refetch({cancelRefetch: false});

            if (older.error) {
                const hashes = new Set(olderIds.map((id) => hashKey(eventKeys.detail(id))));

                void client.refetchQueries({predicate: ({queryHash, state}) => state.status === 'error' && hashes.has(queryHash)});
            }
        },
    };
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
        mutationFn: (eventId: string) => showingSaved(queryClient, () => eventService.deleteEvent(eventId)),
        onSettled: () => {
            [eventKeys, eventFloorMapKeys, reservationKeys].forEach(({all}) => queryClient.invalidateQueries({queryKey: all}));
        },
    });
}
