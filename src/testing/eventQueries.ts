interface EventsQuery {
    data?: {id: string; status?: string}[];
}

/** What `useOperationalEvents` answers in a component test, where `useEventsByVenue` answers with this. */
export function onlyOperational<T extends EventsQuery>(query: T): T {
    return {...query, data: query.data?.filter(({status}) => status === 'confirmed' || status === 'cancelled')};
}

/** A query for all events that nobody needs has no venue, and then it stays without an answer. */
export function allEventsOf<T extends EventsQuery>(venueId: unknown, query: T): T {
    return venueId ? query : {...query, data: undefined, isLoading: false, isError: false};
}
