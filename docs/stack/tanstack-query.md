# TanStack Query + Firestore Integration

> Last verified: 2026-11-21 (docs↔code audit — production path and DevTools gating reconciled with source)

## Overview

TanStack Query v5 manages all server-side data that comes from Firestore. It replaces what would otherwise be Redux thunks + slices for every Firestore collection.

- **Core package:** `@tanstack/react-query` ^5.x — this is what production code uses (`useQuery` / `useMutation`)
- **Typed services:** `src/services/*.ts` wrap the raw Firestore SDK; they are the only layer that touches Firebase
- **DevTools:** `@tanstack/react-query-devtools` ^5.x — mounted **only in development AND only on desktop viewports**
- `@tanstack-query-firebase/react` is installed, but the `src/utils/react-query/useFirestore*` hooks that wrap its
  `useDocumentQuery` / `useCollectionQuery` are **unused examples, not production architecture**. Do not copy them
  into new code; follow the path below.

## The Production Data Path

```
Component / page
  → project hook (src/hooks/*.hooks.ts)        ← useQuery / useMutation, owns queryKey + cache invalidation
    → typed service (src/services/*.ts)         ← the only Firestore SDK caller; maps snapshots to app types
      → Firestore
  → queryClient cache → automatic UI re-render
```

Components never call Firebase directly and never call a service directly. A hook is the seam: it composes the query,
the hierarchical key, and the invalidation; the service owns reads/writes and typed errors (`FirestoreServiceError`).

```typescript
// src/hooks/venues.hooks.ts (illustrative — see the real file)
const venueKeys = {
    all: ['venues'] as const,
    detail: (venueId: string) => [...venueKeys.all, venueId] as const,
};

export function useVenue(venueId: string | undefined | null) {
    return useQuery<Venue | null, FirestoreServiceError>({
        queryKey: venueKeys.detail(venueId!),
        queryFn: () => venueService.getVenue(venueId!),  // typed service → Firestore
        enabled: !!venueId,
    });
}

export function useCreateVenue() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateVenueInput) => venueService.createVenue(data),
        onSuccess: () => { queryClient.invalidateQueries({queryKey: venueKeys.all}); },
    });
}
```

## Configuration

The `QueryClient` is configured once in `src/utils/react-query/queryClient.ts`:

```ts
export const queryClient: QueryClient = new QueryClient({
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
| `staleTime`            | 5 minutes  | Firestore data (venues, events, users) doesn't change every few seconds. 5 min is a good balance of freshness vs. reads.              |
| `gcTime`               | 30 minutes | If a user navigates away from a page and comes back within 30 min, the cached data appears instantly while a background refetch runs. |
| `retry`                | 1          | Retry once on transient failures (network blips), but don't hammer a failing endpoint.                                                |
| `refetchOnWindowFocus` | true       | When a user switches tabs and returns, stale data refreshes automatically. Keeps the floor view accurate.                             |

## Provider

`QueryProvider` wraps `QueryClientProvider` and conditionally mounts the DevTools. It sits between Redux `Provider` and
`ThemeProvider` in `src/main.tsx` (it reads auth state from Redux but has no router/theme dependency).

```tsx
// src/utils/react-query/QueryProvider.tsx
export function QueryProvider({children}: QueryProviderProps): React.ReactElement {
    // ThemeProvider is BELOW this component, so theme.breakpoints are unavailable —
    // a raw min-width:600px media query keeps mobile viewports free of the devtools icon.
    const isDesktop = useMediaQuery('(min-width:600px)');

    return (
        <QueryClientProvider client={queryClient}>
            {children}
            {import.meta.env.DEV && isDesktop && <ReactQueryDevtools initialIsOpen={false} buttonPosition='bottom-left'/>}
        </QueryClientProvider>
    );
}
```

`ReactQueryDevtools` is **DEV-only and desktop-only** — `import.meta.env.DEV && isDesktop`. It does not render in
production builds, and it does not render on mobile (<600px) viewports.

## Query Key Convention

Always use hierarchical keys for precise cache invalidation:

| Key                            | What it targets   |
|--------------------------------|-------------------|
| `['venues']`                   | All venue queries |
| `['venues', venueId]`          | A single venue    |
| `['venues', venueId, 'users']` | Users of a venue  |
| `['events']`                   | All events        |
| `['events', eventId]`          | A single event    |

**Rule of thumb:** The first element is the collection name. Each subsequent element narrows the scope. This lets you invalidate broad or specific caches with a single call.

```ts
// Invalidate everything related to venues
queryClient.invalidateQueries({queryKey: ['venues']});

// Invalidate only one specific venue
queryClient.invalidateQueries({queryKey: ['venues', venueId]});
```

## Rules

1. **Never** import Firebase SDK directly in components — go through a project hook that calls a typed service
2. **Never** call a service directly from a component/pages — the hook is the seam for keying and invalidation
3. **Never** put Firestore data in Redux — it belongs in TanStack Query's cache
4. **Always** call `queryClient.invalidateQueries()` in mutation `onSuccess`/`onSettled`
5. **Always** use hierarchical query keys
6. **Do not** use the `src/utils/react-query/useFirestore*` examples as the production pattern — they are unused
7. **Use staleTime** per-query when a specific collection needs fresher data (e.g., reservations during service: `staleTime: 30_000`)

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
