interface EventsQuery {
    data?: {status?: string}[];
}

/** What `useCurrentEvents` answers in a component test that has these events. */
export function withoutDrafts<T extends EventsQuery>(query: T): T {
    return {...query, data: query.data?.filter(({status}) => status !== 'draft')};
}
