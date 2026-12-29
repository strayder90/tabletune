---
name: data-firestore
description: Table Tune data layer (Firestore services, TanStack Query hooks, Redux boundaries). Use when adding or changing a service, query, mutation, collection, field, index or migration, or when data is stale or missing.
---

# Data and Firestore

```
page → component → hook (src/hooks/*.hooks.ts) → service (src/services/*.ts) → Firestore
login/logout: component → hook → thunk → authorization/services/authService → Firebase Auth
```

Firebase SDK imports belong in services only. Firestore data never goes into Redux; Redux holds auth, selected venue,
onboarding progress and UI tabs.

**Copy `src/services/venues.ts` and `src/hooks/venues.hooks.ts`.** Don't copy `src/utils/react-query/useFirestore*.ts`.

## Service

- Read with `readFormattedDocument(s)` from `src/services/formattedReads.ts`; a missing document returns `null`.
- Wrap errors: `throw mapToFirestoreServiceError(error, 'Failed to …')`.
- Timestamps leave the service as ISO strings. Add a new timestamp field to `DATE_FIELDS` in `src/utils/date-utils.ts`.
- Writes set `createdAt` / `updatedAt` with `serverTimestamp()`. Firestore rejects `undefined`: omit it or use `null`.
- Fields are camelCase, typed in `src/types/firestore.ts` with `Create*Input` and `Update*Input`.
- Writes that must succeed together use a batch or transaction. A check that a write depends on belongs inside the
  transaction.

## Hook

```ts
export function useThing(id: string | undefined | null): UseQueryResult<Thing | null, FirestoreServiceError> {
    return useQuery<Thing | null, FirestoreServiceError>({
        queryKey: thingKeys.detail(id!),
        queryFn: () => thingService.getThing(id!),
        enabled: !!id,
    });
}
```

- Keys come from `src/hooks/queryKeys.ts`; extend that file. Everything the query filters by must be in the key.
- Mutations invalidate every affected key in `onSuccess`, including related entities.
- Defaults (5 min stale, 30 min cache, one retry) are in `src/utils/react-query/queryClient.ts`.
- A **disabled** query has `isLoading: false` and `data: undefined`. That is unresolved, not empty. Check that a read has
  settled before redirecting, clearing state or showing an empty view.
- Data that colleagues change during service is **live**: `useLiveQuery` from `src/hooks/liveQuery.ts` takes `read` (the `get*`
  function) and `watch` (its `watch*` twin, built on `src/services/liveReads.ts`). Both use the same query builder. Copy
  `useTablesByFloorMap`. Never poll, and never import `onSnapshot` elsewhere: ESLint rejects it.
- A live value can change while a form is open. Fill the form once per record and keep the fields somebody has touched. When you save,
  compare with what the form was filled from, not with the newest value: a field that was never shown would look emptied.

## Tenancy

- `organizationId` is the tenant key; venue data also has `venueId`. List queries on org-scoped collections **must**
  filter by `organizationId` or the rules reject the whole query. `tables` has only `venueId`; copy its queries.
- Take both ids from `useActiveVenue()`. Never pair ids from different sources.

## Domain rules

- Table status is derived with `useTableStatusMap()`, never stored on the table.
- Reservations are written only through `src/services/reservations.ts` (`writeReservationAtomically`), which maintains
  `reservationTableLocks` against double booking.
- One collection holds two kinds of reservation: event (`eventId`, `date`, `time`) and restaurant
  (`bookingType: 'service'`, `serviceDate`, `startsAt`). Handle or exclude both on purpose.
- Deleting an event, a venue or a customer deletes everything in it: `src/services/cascadeDelete.ts`. Add a new collection there too.
- `eventFloorMaps` are immutable snapshots. Draft events are filtered with `src/utils/eventVisibility.ts`.
- Service dates use the venue's time zone and can cross midnight: `src/utils/venue-time.ts`.

## Schema, index, rules, migration

Ask the user before changing the schema or loosening a rule. Then change together:

1. Type and inputs in `src/types/firestore.ts`
2. Service, query keys, hook
3. `.config/firebase/firestore.rules` and a test in `scripts/rules-tests/` (see the `permissions` skill)
4. `.config/firebase/firestore.indexes.json` when filters are combined with a range or sort on another field
5. Existing documents: treat the missing field as legacy data, or write a script that is a dry run by default, is safe
   to re-run, and writes only with `--apply`. Only the user runs it with `--apply`: staging uses live data.

Collections: `docs/architecture/firestore-data-model.md`. Local data: `docs/pages/local-emulators.md`.

## Tests

Service tests mock the SDK and check tenant filters, payload, error mapping and missing documents. Hook tests mock the
service and use `createWrapper` from `src/hooks/__tests__/testUtils.ts`. Past mistakes: search
`.ai/memory/lessons/data-firestore.md`.
