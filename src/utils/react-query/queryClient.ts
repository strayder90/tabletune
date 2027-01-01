import {MutationCache, QueryCache, QueryClient} from '@tanstack/react-query';
import type {Query} from '@tanstack/react-query';

import {isConnectionError, isReadTimeoutError, isUnconfirmedError} from '@/services/errors';
import {staleReads} from '@/utils/react-query/staleReads';

/**
 * A refresh in the background that finds no connection leaves the page as it was: the loaded data is still the best we
 * have, and an error screen would throw away what somebody is typing. Every other error, such as lost access, still shows,
 * and a later connection problem doesn't hide it.
 */
function createQueryCache(): QueryCache {
    const refused = new WeakSet<Query<unknown, unknown, unknown>>();

    return new QueryCache({
        onSuccess: (_data, query) => {
            refused.delete(query);
            staleReads.answered(query);
        },
        onError: (error, query) => {
            if (!isConnectionError(error)) {
                refused.add(query);
            } else if (query.state.data !== undefined && !refused.has(query)) {
                query.setState({status: 'success', error: null});
                staleReads.add(query);
            }
        },
    });
}

/**
 * Singleton QueryClient configured for the Table Tune app.
 *
 * staleTime: 5 minutes — Firestore data doesn't change as frequently as REST APIs.
 *   Components using the same queryKey share the cache and won't refetch within this window.
 *
 * gcTime: 30 minutes — garbage collect unused queries after 30 min of inactivity.
 *
 * networkMode: 'always' — Firestore notices by itself that it is offline and then fails. The default mode would pause the
 *   query instead, which pages cannot tell from an empty list, and would leave a save waiting without a word.
 */
export const queryClient: QueryClient = new QueryClient({
    queryCache: createQueryCache(),
    // Nobody knows whether this save arrived, so what is on screen may be wrong either way. Ask again.
    mutationCache: new MutationCache({
        onError: (error) => { if (isUnconfirmedError(error)) void queryClient.invalidateQueries(); },
    }),
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000, // 5 minutes
            gcTime: 30 * 60 * 1000,   // 30 minutes (renamed from cacheTime in v5)
            // Retry once on failure. A read that already waited its full time shows its error instead.
            retry: (failures, error) => failures < 1 && !isReadTimeoutError(error),
            refetchOnWindowFocus: true, // Refetch when user returns to tab
            networkMode: 'always',
            refetchOnReconnect: true, // Off by default in the 'always' mode
        },
        mutations: {networkMode: 'always'},
    },
});
