interface QueryState {
    isLoading: boolean;
    isError: boolean;
    refetch: () => unknown;
}

/** One state for several reads that a page needs together. `refetch` asks again only for what failed. */
export function joinQueries(queries: readonly QueryState[]): {isLoading: boolean; isError: boolean; refetch: () => void} {
    const failed = queries.filter(({isError}) => isError);

    return {
        isLoading: queries.some(({isLoading}) => isLoading),
        isError: failed.length > 0,
        refetch: () => { for (const query of failed) void query.refetch(); },
    };
}
