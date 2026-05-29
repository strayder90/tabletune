import {QueryClient} from '@tanstack/react-query';

/**
 * Singleton QueryClient configured for the Table Tune app.
 *
 * staleTime: 5 minutes — Firestore data doesn't change as frequently as REST APIs.
 *   Components using the same queryKey share the cache and won't refetch within this window.
 *
 * gcTime: 30 minutes — garbage collect unused queries after 30 min of inactivity.
 */
export const queryClient: QueryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000, // 5 minutes
            gcTime: 30 * 60 * 1000,   // 30 minutes (renamed from cacheTime in v5)
            retry: 1,                  // Retry once on failure
            refetchOnWindowFocus: true, // Refetch when user returns to tab
        },
    },
});
