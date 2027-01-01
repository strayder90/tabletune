# TanStack Query Hooks — Reference

> All hooks for tables and floor maps, their signatures, query keys, invalidation behavior, and usage examples.
> Layer: Components → TanStack Query Hooks → Service Functions → Firebase SDK

---

## 1. Architecture Overview

```
┌──────────────────────────────┐
│     UI Components            │  ← FloorCanvas, TablePopup, PropertiesPanel
│     useTables(), useTable()  │
├──────────────────────────────┤
│   TanStack Query Hooks       │  ← THIS LAYER (src/hooks/)
│   useQuery / useMutation     │
├──────────────────────────────┤
│   Service Functions          │  ← src/services/tables.ts, floorMaps.ts
│   getTable(), createTable()  │
├──────────────────────────────┤
│   Firebase SDK               │  ← firebase/firestore
│   getDoc(), setDoc()         │
└──────────────────────────────┘
```

### Query Key Hierarchy

```
tableKeys
├── all                              ['tables']
├── byVenue(venueId)                 ['tables', 'venue', venueId]
│   └── byVenueWithStatus(id, stat)  ['tables', 'venue', venueId, status]
├── byFloorMap(floorMapId)           ['tables', 'floorMap', floorMapId]
└── detail(tableId)                  ['tables', tableId]

floorMapKeys
├── all                              ['floor_maps']
├── byVenue(venueId)                 ['floor_maps', 'venue', venueId]
│   └── active(venueId)              ['floor_maps', 'venue', venueId, 'active']
└── detail(mapId)                    ['floor_maps', mapId]
```

### Live Reads (`useLiveQuery`)

`useLiveQuery({queryKey, read, watch, enabled, select, placeholderData})` in `src/hooks/liveQuery.ts` is `useQuery` plus
one Firestore listener per query key. The listener's values go into the query cache, so every viewer of that key sees a
change by anybody at once. `read` is the `get*` service function and `watch` the matching `watch*` one beside it;
`src/services/liveReads.ts` is the only place that uses `onSnapshot`.

- The first answer comes from the listener too, so a list is formatted and drawn once. `read` runs only when listening is refused or
  silent for 5 seconds (`LISTENER_SILENT_MS`); then whichever answers first counts.
- After a change only the changed documents are formatted again; the others stay the same objects.
- Snapshots from Firestore's memory (`fromCache`) are skipped, so a lost connection does not empty a view.
- A listener stays for 60 seconds after its last viewer leaves.
- After a refusal the plain `read` is used, and listening starts again after 30 seconds.
- `closeLiveQueries` stops all listeners when the signed-in user changes (`startSession`).
- `openLiveQuery(client, source)` opens the same listener before the page is there. `startSession` uses it with the sources in
  `src/hooks/liveSources.ts`, which the hooks use too: the page finds the listener and opens none of its own.

**Live:** `useTablesByVenue`, `useTablesByFloorMap`, `useFloorMap`, `useFloorMapsByVenue`, `useActiveFloorMap`,
`useEvent`, `useEventsByVenue`, `useCurrentEvents`, `useReservation`, `useReservationsByEvent`, `useReservationsByEvents`,
`useServiceReservations`, `useScheduleReservations`.
**Not live:** guest profiles (their names are on the bookings, so a new name still shows at once), users, roles, venues, activity logs, analytics
(`useReservationsByVenue`) and the immutable `eventFloorMaps`.

### Saved bookings show at once

The database accepts a booking and reports it to the listeners in two steps. A page must not wait for the second one, or a
table that was just given away looks free. So every mutation that changes a booking runs inside `showingSaved`
(`src/hooks/showingSaved.ts`), and so does deleting an event:

1. `writeReservationAtomically` tells `observeSavedReservations` what the booking was before and what it is now. It does that
   after the commit, never from inside the transaction.
2. `showingSaved` puts that booking into every loaded query that names a `bookings` scope and would find it there, and takes it
   out of the others. The scope (`holds`, `position`) repeats the filters and the order of the query, so organization, venue,
   event, kind and days are respected. A list nobody has loaded stays unloaded.
3. The listener stays in charge. A report is older than the save while the booking in it still has the `updatedAt` that the save
   replaced, and newer from then on. Only times of the server are compared, never the clock of the device. `src/hooks/liveSaves.ts`
   puts the save into older reports and older reads.

A normal save costs no extra read, write or listener. If a report is still missing after 5 seconds (`REPORT_LATE_MS`), the one
booking is read, at most four times and each time later. A refused listener and a sign-out forget everything that was kept, and
nothing is saved in the browser.

**When you add something:** a new query that shows bookings names its `bookings` scope, and a new mutation that changes one runs
inside `showingSaved`. Don't patch the cache from a page. Tests: `savedReservations.hooks.test.tsx` and `instantTables.test.tsx`
use a database double that reports late on purpose (`src/testing/fakeFirestore.ts`), `e2e/instant-tables.spec.ts` holds the real
reports back. Why and how fast: [the report](../performance/instant-table-status-synchronization.md).

### Invalidation Rules

| Mutation Hook          | Invalidates on Success                                           |
|------------------------|------------------------------------------------------------------|
| `useCreateTable`       | `tableKeys.all`                                                  |
| `useUpdateTable`       | `tableKeys.detail(tableId)` + `tableKeys.all`                    |
| `useDeleteTable`       | `tableKeys.all`                                                  |
| `useCreateFloorMap`    | `floorMapKeys.all`                                               |
| `useUpdateFloorMap`    | `floorMapKeys.detail(mapId)` + `floorMapKeys.all`                |
| `useSetActiveFloorMap` | `floorMapKeys.byVenue(venueId)` + `floorMapKeys.active(venueId)` |
| `useDeleteFloorMap`    | `floorMapKeys.byVenue(venueId)` + `floorMapKeys.all`             |

---

## 2. Table Hooks

### `useTable(tableId)`

Fetches a single table by document ID.

```typescript
type UseTable = (tableId: string | undefined | null) => UseQueryResult<Table | null, FirestoreServiceError>;
```

| Param     | Type                          | Description                                         |
|-----------|-------------------------------|-----------------------------------------------------|
| `tableId` | `string \| undefined \| null` | The table document ID. Hook is disabled when falsy. |

**Returns:** `Table | null` — null when document doesn't exist.

**Query key:** `tableKeys.detail(tableId)` → `['tables', tableId]`

**Example:**

```tsx
const {data: table, isLoading, error} = useTable(tableId);

if (isLoading) return <LoadingSpinner />;
if (error) return <AppBanner severity="error">{error.message}</AppBanner>;
if (!table) return <AppBanner severity="info">Table not found</AppBanner>;

return <div>{table.label} — {table.capacity} seats</div>;
```

---

### `useTablesByVenue(venueId, status?)`

Fetches all tables for a venue, optionally filtered by status.

```typescript
type UseTablesByVenue = (
    venueId: string | undefined | null,
    status?: TableStatus
) => UseQueryResult<Table[], FirestoreServiceError>;
```

| Param     | Type                          | Description                                  |
|-----------|-------------------------------|----------------------------------------------|
| `venueId` | `string \| undefined \| null` | The venue ID. Hook is disabled when falsy.   |
| `status`  | `TableStatus` (optional)      | Filter: `'free' \| 'reserved' \| 'occupied'` |

**Returns:** `Table[]` — empty array when no tables found.

**Query key:**

- Without status: `tableKeys.byVenue(venueId)` → `['tables', 'venue', venueId]`
- With status: `tableKeys.byVenueWithStatus(venueId, status)` → `['tables', 'venue', venueId, status]`

**Example:**

```tsx
// All tables
const {data: allTables} = useTablesByVenue(venueId);

// Only free tables
const {data: freeTables} = useTablesByVenue(venueId, 'free');
```

---

### `useTablesByFloorMap(venueId, floorMapId)`

Fetches all tables assigned to a specific floor map. Live.

```typescript
type UseTablesByFloorMap = (
    venueId: string | undefined | null,
    floorMapId: string | undefined | null
) => UseQueryResult<Table[], FirestoreServiceError>;
```

| Param        | Type                          | Description                                    |
|--------------|-------------------------------|------------------------------------------------|
| `venueId`    | `string \| undefined \| null` | The venue ID. Hook is disabled when falsy.     |
| `floorMapId` | `string \| undefined \| null` | The floor map ID. Hook is disabled when falsy. |

**Returns:** `Table[]` — empty array when no tables on this map.

**Query key:** `tableKeys.byFloorMap(venueId, floorMapId)` → `['tables', 'venue', venueId, 'floorMap', floorMapId]`

**Example (canvas integration):**

```tsx
// Inside TableLayer component
const {data: tables, isLoading, error} = useTablesByFloorMap(venueId, floorMapId);

if (!floorMapId) return null;               // No map selected
if (isLoading) return null;                  // No flash, tables appear on arrival
if (error) return <Text text="Failed to load tables" fill="red"/>;
if (!tables || tables.length === 0) return null; // Empty map, grid only

return tables
    .filter(t => t.positionX != null && t.positionY != null)
    .map(table => <TableShape key={table.id} table={table}/>);
```

**Canvas layer usage:** TableLayer is a Konva `<Layer>` inside the FloorCanvas stage. It queries Firestore via this hook
and renders each table as a `<TableShape>` Konva Group with status-colored Circle or Rect elements.

---

### `useCreateTable()`

Creates a new table on a floor map.

```typescript
type UseCreateTable = () => UseMutationResult<string, FirestoreServiceError, CreateTableInput>;
```

| Mutation input | Type               | Description                                                                     |
|----------------|--------------------|---------------------------------------------------------------------------------|
| `data`         | `CreateTableInput` | `{ venueId, floorMapId?, label, capacity, shape, positionX?, positionY?, ... }` |

**Returns:** `string` — the auto-generated document ID of the new table.

**Invalidates:** `tableKeys.all` → all table list queries refetch.

**Example:**

```tsx
const createTable = useCreateTable();

const handleAddTable = () => {
    createTable.mutate({
        venueId: 'venue-123',
        floorMapId: 'map-456',
        label: 'T5',
        capacity: 6,
        shape: 'round',
    }, {
        onSuccess: (newId) => toast.success(`Table created: ${newId}`),
        onError: (err) => toast.error(err.message),
    });
};
```

---

### `useUpdateTable()`

Updates an existing table (position, label, capacity, shape, etc.).

```typescript
type UseUpdateTable = () => UseMutationResult<
    void,
    FirestoreServiceError,
    {tableId: string; data: UpdateTableInput}
>;
```

| Mutation input   | Type               | Description              |
|------------------|--------------------|--------------------------|
| `params.tableId` | `string`           | The table to update      |
| `params.data`    | `UpdateTableInput` | Partial fields to update |

**Invalidates:** `tableKeys.detail(tableId)` + `tableKeys.all`

**Example:**

```tsx
const updateTable = useUpdateTable();

// After dragging a table to new position
const handleDragEnd = (e: KonvaEventObject<DragEvent>) => {
    updateTable.mutate({
        tableId: 'table-789',
        data: {
            positionX: Math.round(e.target.x()),
            positionY: Math.round(e.target.y()),
        },
    });
};
```

---

### `useDeleteTable()`

Deletes a table from a floor map.

```typescript
type UseDeleteTable = () => UseMutationResult<
    void,
    FirestoreServiceError,
    {tableId: string}
>;
```

| Mutation input   | Type     | Description         |
|------------------|----------|---------------------|
| `params.tableId` | `string` | The table to delete |

**Invalidates:** `tableKeys.all`

**Example:**

```tsx
const deleteTable = useDeleteTable();

<IconButton onClick={() => deleteTable.mutate({tableId: 'table-789'})}>
    <DeleteIcon/>
</IconButton>
```

---

## 3. Floor Map Hooks

### `useFloorMap(mapId)`

Fetches a single floor map by document ID. Live.

```typescript
type UseFloorMap = (
    mapId: string | undefined | null
) => UseQueryResult<FloorMap | null, FirestoreServiceError>;
```

| Param   | Type                          | Description                                             |
|---------|-------------------------------|---------------------------------------------------------|
| `mapId` | `string \| undefined \| null` | The floor map document ID. Hook is disabled when falsy. |

**Returns:** `FloorMap | null` — null when document doesn't exist.

**Query key:** `floorMapKeys.detail(mapId)` → `['floorMaps', mapId]`

---

### `useFloorMapsByVenue(venueId)`

Fetches all floor maps for a venue, ordered by most recently updated.

```typescript
type UseFloorMapsByVenue = (venueId: string | undefined | null) => UseQueryResult<FloorMap[], FirestoreServiceError>;
```

| Param     | Type                          | Description                                |
|-----------|-------------------------------|--------------------------------------------|
| `venueId` | `string \| undefined \| null` | The venue ID. Hook is disabled when falsy. |

**Returns:** `FloorMap[]` — empty array when no maps exist.

**Query key:** `floorMapKeys.byVenue(venueId)` → `['floor_maps', 'venue', venueId]`

**Example:** Used by the Map Selector dropdown to list all saved layouts.

---

### `useActiveFloorMap(venueId)`

Fetches the currently active (published) floor map for a venue.

```typescript
type UseActiveFloorMap = (venueId: string | undefined | null) => UseQueryResult<FloorMap | null, FirestoreServiceError>;
```

| Param     | Type                          | Description                                |
|-----------|-------------------------------|--------------------------------------------|
| `venueId` | `string \| undefined \| null` | The venue ID. Hook is disabled when falsy. |

**Returns:** `FloorMap | null` — null when no map is set as active.

**Query key:** `floorMapKeys.active(venueId)` → `['floor_maps', 'venue', venueId, 'active']`

**Example:** Used on app load to determine which floor plan to display.

```tsx
const {data: activeMap} = useActiveFloorMap(venueId);

if (!activeMap) {
    return <EmptyState message="No floor map published yet" action="Create one"/>;
}
```

---

### `useCreateFloorMap()`

Creates a new floor map.

```typescript
type UseCreateFloorMap = () => UseMutationResult<string, FirestoreServiceError, CreateFloorMapInput>;
```

| Mutation input | Type                  | Description                                                                          |
|----------------|-----------------------|--------------------------------------------------------------------------------------|
| `data`         | `CreateFloorMapInput` | `{ venueId, organizationId, name, activeMap?, canvasWidth, canvasHeight, gridStep }` |

**Returns:** `string` — the auto-generated document ID.

**Invalidates:** `floorMapKeys.all`

---

### `useUpdateFloorMap()`

Updates an existing floor map (name, canvas settings, grid step, active status).

```typescript
type UseUpdateFloorMap = () => UseMutationResult<
    void,
    FirestoreServiceError,
    {mapId: string; data: UpdateFloorMapInput}
>;
```

| Mutation input | Type                  | Description              |
|----------------|-----------------------|--------------------------|
| `params.mapId` | `string`              | The floor map to update  |
| `params.data`  | `UpdateFloorMapInput` | Partial fields to update |

**Invalidates:** `floorMapKeys.detail(mapId)` + `floorMapKeys.all`

**Example:** Saving canvas viewport settings when user finishes editing.

```tsx
const saveMap = useUpdateFloorMap();

const handleSave = () => {
    saveMap.mutate({
        mapId: activeMap.id,
        data: {canvasWidth: 1920, canvasHeight: 1080},
    });
};
```

---

### `useSetActiveFloorMap()`

Puts a floor map of a venue in use, or takes it out of use. One transaction reads all floors of the venue and switches the others off. The caller
says which state it wants, so a second person who presses the same button changes nothing.

```typescript
type UseSetActiveFloorMap = () => UseMutationResult<
    void,
    FirestoreServiceError,
    {venueId: string; mapId: string; organizationId: string; isActive: boolean}
>;
```

| Mutation input          | Type      | Description                                 |
|-------------------------|-----------|---------------------------------------------|
| `params.venueId`        | `string`  | The venue whose active map is being changed |
| `params.mapId`          | `string`  | The floor map to change                     |
| `params.organizationId` | `string`  | Whose lists are read again                  |
| `params.isActive`       | `boolean` | Whether it should be in use                 |

**Invalidates:** `floorMapKeys.byVenue(venueId)` + `floorMapKeys.active(venueId)`

**Example:**

```tsx
const publishMap = useSetActiveFloorMap();

<Button onClick={() => publishMap.mutate({venueId, mapId: currentMap.id, organizationId, isActive: true})}>
    Publish Layout
</Button>
```

---

### `useDeleteFloorMap()`

Deletes a floor map. Does NOT unlink tables that reference this map.

```typescript
type UseDeleteFloorMap = () => UseMutationResult<
    void,
    FirestoreServiceError,
    {venueId: string; mapId: string}
>;
```

| Mutation input   | Type     | Description                               |
|------------------|----------|-------------------------------------------|
| `params.venueId` | `string` | The venue (needed for cache invalidation) |
| `params.mapId`   | `string` | The floor map to delete                   |

**Invalidates:** `floorMapKeys.byVenue(venueId)` + `floorMapKeys.all`

---

## 4. Error Handling

All hooks use `FirestoreServiceError` as their error type:

```typescript
class FirestoreServiceError extends Error {
    code: string;  // e.g. 'firestore/permission-denied', 'firestore/not-found'
}
```

Pattern for handling errors in components:

```tsx
const {data, error, isLoading} = useTablesByFloorMap(venueId, mapId);

if (error) {
    return (
        <AppBanner severity="error">
            {error.code === 'firestore/permission-denied'
                ? 'You don\'t have access to this data.'
                : error.message}
        </AppBanner>
    );
}
```

For mutations:

```tsx
const createTable = useCreateTable();

const handleSubmit = () => {
    createTable.mutate(input, {
        onError: (error) => {
            toast.error(error.message);
        },
    });
};
```

---

## 5. Query Client Configuration

Defaults from `src/utils/react-query/queryClient.ts`:

| Setting                | Value      | Rationale                                |
|------------------------|------------|------------------------------------------|
| `staleTime`            | 5 minutes  | Firestore data doesn't change rapidly    |
| `gcTime`               | 30 minutes | Keep cache for navigation back-and-forth |
| `retry`                | 1          | Retry once on transient failure          |
| `refetchOnWindowFocus` | `true`     | Fresh data when user returns to tab      |

---

## 6. Quick Reference

### All Hooks at a Glance

| Hook                   | Type     | Input                 | Returns            |
|------------------------|----------|-----------------------|--------------------|
| `useTable`             | Query    | `tableId`             | `Table \| null`    |
| `useTablesByVenue`     | Query    | `venueId, status?`    | `Table[]`          |
| `useTablesByFloorMap`  | Query    | `venueId, floorMapId` | `Table[]`          |
| `useCreateTable`       | Mutation | `CreateTableInput`     | `string` (new ID)  |
| `useUpdateTable`       | Mutation | `{tableId, data}`      | `void`             |
| `useDeleteTable`       | Mutation | `{tableId}`            | `void`             |
| `useFloorMap`          | Query    | `mapId`               | `FloorMap \| null` |
| `useFloorMapsByVenue`  | Query    | `venueId`             | `FloorMap[]`       |
| `useActiveFloorMap`    | Query    | `venueId`             | `FloorMap \| null` |
| `useCreateFloorMap`    | Mutation | `CreateFloorMapInput` | `string` (new ID)  |
| `useUpdateFloorMap`    | Mutation | `{mapId, data}`       | `void`             |
| `useSetActiveFloorMap` | Mutation | `{venueId, mapId, organizationId, isActive}` | `void` |
| `useDeleteFloorMap`    | Mutation | `{venueId, mapId}`    | `void`             |

### Query Key Patterns

| Pattern         | Example                                      |
|-----------------|----------------------------------------------|
| Single document | `['tables', tableId]`                        |
| Collection list | `['tables', 'venue', venueId]`               |
| Filtered list   | `['tables', 'venue', venueId, 'free']`       |
| Nested list     | `['tables', 'floorMap', floorMapId]`         |
| Single match    | `['floor_maps', 'venue', venueId, 'active']` |

---

## 7. Related Files

| File                                        | Purpose                                |
|---------------------------------------------|----------------------------------------|
| `src/hooks/queryKeys.ts`                    | Query key factory functions            |
| `src/hooks/tables.hooks.ts`                 | Table query + mutation hooks           |
| `src/hooks/floorMaps.hooks.ts`              | Floor map query + mutation hooks       |
| `src/services/tables.ts`                    | Service layer wrapped by hooks         |
| `src/services/floorMaps.ts`                 | Service layer wrapped by hooks         |
| `src/utils/react-query/queryClient.ts`      | QueryClient config (staleTime, gcTime) |
| `src/types/firestore.ts`                    | TypeScript types for all entities      |
| `docs/architecture/firestore-data-model.md` | Authoritative Firestore schema         |
