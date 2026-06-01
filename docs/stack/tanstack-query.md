# TanStack Query + Firestore Integration

## Overview

TanStack Query v5 manages all server-side data that comes from Firestore. It replaces what would otherwise be Redux thunks + slices for every Firestore collection.

- **Core package:** `@tanstack/react-query` ^5.x
- **Firestore hooks:** `@tanstack-query-firebase/react` ^2.x
- **DevTools:** `@tanstack/react-query-devtools` ^5.x (dev only)

## Configuration

The `QueryClient` is configured once in `src/utils/react-query/queryClient.ts`:

```ts
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 5 * 60 * 1000,  // 5 min — Firestore data is relatively stable
            gcTime: 30 * 60 * 1000,     // 30 min — keep cache during navigation
            retry: 1,                    // Retry once on transient failure
            refetchOnWindowFocus: true,  // Refresh when user returns to the tab
        },
    },
});
```

### Why these defaults?

| Setting                | Value      | Rationale                                                                                                                             |
|------------------------|------------|---------------------------------------------------------------------------------------------------------------------------------------|
| `staleTime`            | 5 minutes  | Firestore data (clubs, events, staff) doesn't change every few seconds. 5 min is a good balance of freshness vs. reads.               |
| `gcTime`               | 30 minutes | If a user navigates away from a page and comes back within 30 min, the cached data appears instantly while a background refetch runs. |
| `retry`                | 1          | Retry once on transient failures (network blips), but don't hammer a failing endpoint.                                                |
| `refetchOnWindowFocus` | true       | When a staff member switches tabs and returns, stale data refreshes automatically. Keeps the floor view accurate.                     |

## Provider

The `QueryProvider` component wraps `QueryClientProvider` + `ReactQueryDevtools`. It's placed between Redux Provider and ThemeProvider in `src/main.tsx`.

```tsx
// src/utils/react-query/QueryProvider.tsx
export function QueryProvider({children}: QueryProviderProps): React.ReactElement {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
            {/*{<ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left"/>} Add this if you want to see tanstack debugger*/}
        </QueryClientProvider>
    );
}
```

The `ReactQueryDevtools` import is commented out by default. Uncomment it in `src/utils/react-query/QueryProvider.tsx` to enable the devtools panel in development.

## Quick Reference

### Fetch a Single Document

```tsx
import {useDocumentQuery} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useClub(clubId: string) {
    const clubRef = doc(db, 'clubs', clubId);
    return useDocumentQuery(clubRef, {
        queryKey: ['clubs', clubId],
        staleTime: 5 * 60 * 1000,
    });
}
```

### Fetch a Collection with Filters

```tsx
import {useCollectionQuery} from '@tanstack-query-firebase/react/firestore';
import {collection, query, where} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

export function useActiveClubs() {
    const clubsQuery = query(collection(db, 'clubs'), where('active', '==', true));
    return useCollectionQuery(clubsQuery, {
        queryKey: ['clubs', 'active'],
    });
}
```

### Mutation (Create/Update)

```tsx
import {useSetDocumentMutation} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {useQueryClient} from '@tanstack/react-query';
import {db} from '@/firebase/firebase';

export function useUpdateClub(clubId: string) {
    const queryClient = useQueryClient();
    const clubRef = doc(db, 'clubs', clubId);

    return useSetDocumentMutation(clubRef, {
        onSuccess: () => {
            // Refetch all club queries
            queryClient.invalidateQueries({queryKey: ['clubs']});
        },
    });
}
```

### Delete a Document

```tsx
import {useDeleteDocumentMutation} from '@tanstack-query-firebase/react/firestore';
import {doc} from 'firebase/firestore';
import {useQueryClient} from '@tanstack/react-query';
import {db} from '@/firebase/firebase';

export function useDeleteClub(clubId: string) {
    const queryClient = useQueryClient();
    const clubRef = doc(db, 'clubs', clubId);

    return useDeleteDocumentMutation(clubRef, {
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: ['clubs']});
        },
    });
}
```

## Query Key Convention

Always use hierarchical keys for precise cache invalidation:

| Key                          | What it targets  |
|------------------------------|------------------|
| `['clubs']`                  | All club queries |
| `['clubs', clubId]`          | A single club    |
| `['clubs', clubId, 'staff']` | Staff of a club  |
| `['events']`                 | All events       |
| `['events', eventId]`        | A single event   |

**Rule of thumb:** The first element is the collection name. Each subsequent element narrows the scope. This lets you invalidate broad or specific caches with a single call.

```ts
// Invalidate everything related to clubs
queryClient.invalidateQueries({queryKey: ['clubs']});

// Invalidate only one specific club
queryClient.invalidateQueries({queryKey: ['clubs', clubId]});
```

## Rules

1. **Never** import Firebase SDK directly in components — use custom hooks that wrap TanStack Query
2. **Never** put Firestore data in Redux — it belongs in TanStack Query's cache
3. **Always** call `queryClient.invalidateQueries()` in mutation `onSuccess`/`onSettled`
4. **Always** use hierarchical query keys
5. **Firestore references** (doc, collection, query) are created inside hooks, never in components
6. **Use staleTime** per-query when a specific collection needs fresher data (e.g., reservations during service: `staleTime: 30_000`)

## Testing

### Mock TanStack Query hooks in unit tests:

```ts
vi.mock('@tanstack/react-query', async () => {
    const actual = await vi.importActual('@tanstack/react-query');
    return {
        ...actual,
        useQuery: vi.fn().mockReturnValue({
            data: [],
            isPending: false,
            isError: false,
            error: null,
        }),
    };
});
```

### For integration tests, use a test QueryClient:

```tsx
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import type {ReactElement} from 'react';

function renderWithProviders(ui: ReactElement) {
    const testQueryClient = new QueryClient({
        defaultOptions: {queries: {retry: false}},
    });
    return render(
        <QueryClientProvider client={testQueryClient}>
            {ui}
        </QueryClientProvider>
    );
}
```

Set `retry: false` in tests to avoid retry delays causing test timeouts.
