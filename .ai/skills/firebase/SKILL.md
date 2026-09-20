# Firebase Skill

> Firebase 12 Auth + Firestore patterns for this project.

## Core Rule

**NEVER** import Firebase SDK directly in components or pages. Always go through the service layer.

```
# Auth (Redux thunks):
Component → Hook → Thunk (Redux) → Service → Firebase SDK

# Firestore (TanStack Query):
Component → Hook → useQuery/useMutation → Service → Firebase SDK
```

## Firebase Initialization

Only in `src/firebase/firebase.ts`:

```ts
import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export {app, auth, db};
```

Config comes from environment variables via `src/firebase/config.ts` (`VITE_FIREBASE_*`).

## Service Layer Placement (split)

- **Firestore services live in `src/services/` (top-level, 12 files)**: `activityLogs.ts`, `errors.ts`, `eventFloorMaps.ts`, `events.ts`, `floorMaps.ts`, `floors.ts`, `guests.ts`, `organizations.ts`, `reservations.ts`, `tables.ts`, `users.ts`, `venues.ts`. Examples: `src/services/floorMaps.ts`, `src/services/events.ts`, `src/services/reservations.ts`, `src/services/errors.ts`.
- **The ONLY module-scoped service is the auth service**: `src/modules/authorization/services/authService.ts` (Redux-thunk pattern — registerUser, loginUser, logoutUser, getCurrentUser, subscribeToAuthState).
- Hooks (`src/hooks/*.hooks.ts`) wrap services with raw `useQuery`/`useMutation` from `@tanstack/react-query`.

```ts
import {signInWithEmailAndPassword} from 'firebase/auth';
import {auth} from '@/firebase/firebase';
import type {User as AuthUser} from '@redux/types';

export class AuthorizationServiceError extends Error {
    public readonly code: string;
    constructor(code: string, message: string) {
        super(message);
        this.name = 'AuthorizationServiceError';
        this.code = code;
    }
}

export async function loginUser(email: string, password: string): Promise<UserCredential> {
    try {
        return await signInWithEmailAndPassword(auth, email, password);
    } catch (error: unknown) {
        throw mapToAuthorizationServiceError(error);
    }
}
```

Key rules:
- Map Firebase types to app types before returning (never leak SDK types).
- Throw typed errors (`AuthorizationServiceError`) with human-readable messages.
- Import `auth`/`db` from `@/firebase/firebase`, not from `firebase/` modules directly.

## Auth State Listener

Single listener at app startup via `AuthStateBootstrap`:

```ts
// modules/authorization/components/AuthStateBootstrap.tsx
useEffect(() => {
    void dispatch(initializeAuthState());
    return () => { teardownAuthStateListener(); };
}, [dispatch]);
```

The thunk wraps `onAuthStateChanged` and dispatches `login`/`logout` to Redux.

## Error Code Mapping

Known Firebase auth errors mapped to readable messages:

| Firebase Code               | Message                          |
|-----------------------------|----------------------------------|
| `auth/email-already-in-use` | This email is already registered |
| `auth/wrong-password`       | Incorrect password               |
| `auth/user-not-found`       | No account exists                |
| `auth/invalid-email`        | The email format is invalid      |
| `auth/invalid-credential`   | Invalid email or password        |
| `auth/too-many-requests`    | Too many attempts, wait          |

## Firestore

Firestore data flows through two distinct patterns depending on the data type:

- **Auth-related Firestore writes** (e.g., user profile creation on registration): Go through Redux thunks to stay coordinated with auth state transitions.
- **Application data** (e.g., events, reservations, venues, users): Go through TanStack Query hooks for automatic caching, deduplication, and real-time subscriptions.

### Data Flow Diagram

```
# Auth-related Firestore (Redux thunks):
Component → Hook → Thunk (Redux) → Service → Firebase SDK

# Application data (TanStack Query):
Component → Hook → useQuery/useMutation → Service → Firebase SDK
```

Example — user profile creation during registration (written via a Redux thunk):

```ts
await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    email: user.email,
    createdAt: serverTimestamp(),
});
```

### Firestore Query Patterns

All application data queries use raw `useQuery`/`useMutation` from `@tanstack/react-query` with service functions. The service layer calls Firestore SDK directly; the hook manages caching and re-rendering.

> **Note:** `@tanstack-query-firebase/react` is installed as a dependency but the project uses raw `useQuery`/`useMutation` instead.

**Collection query (with filters):**

```ts
import {useQuery} from '@tanstack/react-query';
import {getEventsByVenue} from '@/services/events';

export function useVenueEvents(venueId: string) {
    return useQuery({
        queryKey: ['events', 'venue', venueId],
        queryFn: () => getEventsByVenue(venueId),
        staleTime: 5 * 60 * 1000,
        enabled: !!venueId,
    });
}
```

**Single document query:**

```ts
import {useQuery} from '@tanstack/react-query';
import {getEvent} from '@/services/events';

export function useEvent(eventId: string) {
    return useQuery({
        queryKey: ['events', eventId],
        queryFn: () => getEvent(eventId),
        staleTime: 5 * 60 * 1000,
        enabled: !!eventId,
    });
}
```

**Composite query (multiple `where` + `orderBy`):**

```ts
import {useQuery} from '@tanstack/react-query';
import {getReservationsByEventWithStatus} from '@/services/reservations';

export function useEventReservationsWithStatus(eventId: string, status: string) {
    return useQuery({
        queryKey: ['reservations', 'event', eventId, 'status', status],
        queryFn: () => getReservationsByEventWithStatus(eventId, status),
        staleTime: 30 * 1000,
        enabled: !!eventId && !!status,
    });
}
```

**Real-time subscriptions** — Use TanStack Query's `refetchInterval` or `staleTime` + `refetchOnWindowFocus` for polling (the dashboard polls every `DASHBOARD_POLL_INTERVAL_MS = 30_000`). For true real-time, the service layer can use Firestore `onSnapshot()` and update the query cache manually via `queryClient.setQueryData`. The subscription auto-unsubscribes on unmount when managed via a React effect.

**Auth-dependent queries** — Use TanStack Query's `enabled` option to gate queries on authentication:

```ts
import {useQuery} from '@tanstack/react-query';
import {getVenuesByOwner} from '@/services/venues';
import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';

export function useMyVenues() {
    const user = useAppSelector(selectUser);

    return useQuery({
        queryKey: ['venues', 'my', user?.uid],
        queryFn: () => getVenuesByOwner(user!.uid),
        enabled: !!user,
    });
}
```

### Firestore Indexes

Firestore requires composite indexes when a query combines multiple `where` clauses with an `orderBy` on a different field, or uses `where` on multiple fields.

**When a composite index is needed:**

- `where('venueId', '==', x) + orderBy('date', 'desc')` → index on `venueId` ASC, `date` DESC
- `where('venueId', '==', x) + where('status', '==', y) + orderBy('time', 'asc')` → index on `venueId` ASC, `status` ASC, `time` ASC

If a composite index is missing, Firestore throws an error in the browser console with a direct link to create it in the Firebase Console.

**How to create indexes:**

1. Run the query in development. The browser console error includes a **"Create an index"** link.
2. Click the link — it pre-fills the Firebase Console index creation form.
3. Alternatively, go to **Firebase Console > Firestore > Indexes > Add index** and configure manually.
4. For production, manage indexes via `firestore.indexes.json` (see Firebase docs for the JSON format).

**Common index patterns for this app:**

| Query Pattern                                  | Required Index                           |
|------------------------------------------------|------------------------------------------|
| Events by venue, sorted by date                | `venueId` ASC, `date` DESC               |
| Events by venue + status, sorted by date       | `venueId` ASC, `status` ASC, `date` DESC |
| Reservations by venue + status, sorted by time | `venueId` ASC, `status` ASC, `time` ASC  |
| Reservations by venue + date, sorted by time   | `venueId` ASC, `date` ASC, `time` ASC    |
| Staff by venue + role                          | `venueId` ASC, `role` ASC                |

You can also use **single-field index exemptions** — Firestore auto-indexes every field, but you can disable auto-indexing for fields that don't need it to reduce write cost.

### Firestore Security Rules

> **Deployment reality (re-verified 2026-09-20):** the active `.config/firebase/firestore.rules` is the **hardened
> camelCase ruleset** wired via `firebase.json` — NOT a permissive stub. The old "177-byte stub / snake_case backup"
> claims in `.ai` are **stale** (the `.backup`/`.backup.2` files are unused historical artifacts). P0 (`users`
> self-create pivot whitelist + owner-bootstrap exception) and P1 (org-mate create role-enum, never `super_admin`)
> were **fixed and emulator-verified 2026-09-20** (`npm run test:rules` → 29/29 pass). See
> `.ai/rules/firebase-rules.md` and `docs/security/fix-plan.md` for the fix record. Note: the granular example rules
> below mirror the hardened ruleset's helpers (`getUserRole()`, `getUserOrgId()`, `roleIn()`, `isSuperAdmin()`) — the
> vignette is illustrative, the live ruleset is authoritative.

Security rules enforce the permissions defined in `.ai/architecture/permissions-matrix.md` (aspirational target — not enforced in-app; no role-based route guards exist). The frontend hides/shows UI based on role, but the **rules are the authoritative enforcement layer**.

**Basic rule structure for this app:**

```firestore
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Helper: check if user has a specific role at a venue
    function isAuthenticated() {
      return request.auth != null;
    }

    function hasRole(venueId, role) {
      return exists(/databases/$(database)/documents/users/$(request.auth.uid))
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.venueIds.hasAny([venueId])
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == role;
    }

    function isVenueOwner(venueId) {
      return isAuthenticated()
        && exists(/databases/$(database)/documents/venues/$(venueId))
        && get(/databases/$(database)/documents/venues/$(venueId)).data.ownerId == request.auth.uid;
    }

    function isSuperAdmin() {
      return isAuthenticated()
        && get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'super_admin';
    }

    // User profiles — users can read/write their own; venue owners can manage organization users
    match /users/{userId} {
      allow read: if isAuthenticated();
      allow create: if request.auth.uid == userId
        || request.resource.data.organizationId == request.auth.uid;
      allow update: if request.auth.uid == userId
        || resource.data.organizationId == request.auth.uid;
      allow delete: if resource.data.organizationId == request.auth.uid;
    }

    // Venues — venue-scoped access
    match /venues/{venueId} {
      allow read: if isAuthenticated();
      allow write: if isSuperAdmin() || isVenueOwner(venueId);
    }

    // Events — venue-scoped read/write
    match /events/{eventId} {
      allow read: if isAuthenticated();
      allow create: if isSuperAdmin() || hasRole(request.resource.data.venueId, 'manager')
                    || isVenueOwner(request.resource.data.venueId);
      allow update, delete: if isSuperAdmin()
        || isVenueOwner(resource.data.venueId)
        || hasRole(resource.data.venueId, 'manager');
    }

    // Reservations — managed by hostess and above
    match /reservations/{reservationId} {
      allow read: if isAuthenticated();
      allow create: if isAuthenticated()
        && (hasRole(request.resource.data.venueId, 'hostess')
            || hasRole(request.resource.data.venueId, 'manager')
            || isVenueOwner(request.resource.data.venueId)
            || isSuperAdmin());
      allow update, delete: if isAuthenticated()
        && (hasRole(resource.data.venueId, 'hostess')
            || hasRole(resource.data.venueId, 'manager')
            || isVenueOwner(resource.data.venueId)
            || isSuperAdmin());
    }

    // Staff records managed via users collection (above) — no separate staff/ collection
  }
}
```

**Key rule patterns:**

- Authenticated users can read most data (`allow read: if isAuthenticated()`)
- Writes are gated by role using the `hasRole()` helper, which checks the `users/{uid}` document for `venueIds` and `role`
- `venue_owner` access is checked via `isVenueOwner()` looking up `venues/{venueId}.ownerId`
- `super_admin` is checked via `users/{uid}.role`
- All business data (events, reservations, staff) includes a `venueId` field for scoping
- The `request.resource` keyword refers to the incoming data (used in `allow create`), while `resource` refers to the existing document (used in `allow update, delete`)

### Firestore Pagination

Firestore pagination uses `limit()` with cursor-based pagination via `startAfter()`. The `@tanstack-query-firebase/react` package is installed but its wrappers are unused (see legacy note in `.ai/skills/tanstack-query/SKILL.md`). Pagination uses TanStack Query's `useInfiniteQuery` combined with Firestore cursors.

**Pattern: Infinite scroll with `useInfiniteQuery` + Firestore cursors** (illustrative — no paginated view exists in the app yet; in a real implementation route the query through a `src/services/*` function instead of importing `db` directly):

```ts
import {useInfiniteQuery} from '@tanstack/react-query';
import {
    collection, query, where, orderBy, limit, startAfter,
    getDocs, type QueryDocumentSnapshot, type DocumentData,
} from 'firebase/firestore';
import {db} from '@/firebase/firebase';

const PAGE_SIZE = 20;

export function usePaginatedReservations(venueId: string) {
    return useInfiniteQuery({
        queryKey: ['reservations', 'paginated', venueId],
        queryFn: async ({pageParam}: {pageParam: QueryDocumentSnapshot<DocumentData> | null}) => {
            const reservationsRef = collection(db, 'reservations');
            let reservationsQuery = query(
                reservationsRef,
                where('venueId', '==', venueId),
                orderBy('time', 'asc'),
                limit(PAGE_SIZE),
            );

            if (pageParam) {
                reservationsQuery = query(
                    reservationsRef,
                    where('venueId', '==', venueId),
                    orderBy('time', 'asc'),
                    startAfter(pageParam),
                    limit(PAGE_SIZE),
                );
            }

            const snapshot = await getDocs(reservationsQuery);
            const docs = snapshot.docs.map(doc => ({id: doc.id, ...doc.data()}));
            const lastDoc = snapshot.docs[snapshot.docs.length - 1] ?? null;

            return {docs, lastDoc};
        },
        getNextPageParam: (lastPage) => lastPage.lastDoc, // pass lastDoc as next cursor
        initialPageParam: null,
        enabled: !!venueId,
    });
}
```

**Usage in a component:**

```tsx
function ReservationList({venueId}: {venueId: string}) {
    const {
        data,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isPending,
    } = usePaginatedReservations(venueId);

    if (isPending) return <Loading />;

    const reservations = data?.pages.flatMap(page => page.docs) ?? [];

    // Attach an IntersectionObserver to a sentinel element to trigger fetchNextPage
    return (
        <>
            {reservations.map(r => <ReservationCard key={r.id} reservation={r} />)}
            {hasNextPage && (
                <div ref={sentinelRef}> {/* sentinel triggers fetchNextPage */ }
                    {isFetchingNextPage ? <Loading /> : null}
                </div>
            )}
        </>
    );
}
```

**Key points:**

- Cursor-based pagination uses `startAfter(lastVisibleDoc)` — never use offset-based pagination with Firestore (it's costly and doesn't scale)
- Each page returns the last document from the snapshot as the cursor for the next page
- `getNextPageParam` returns `undefined` when there are no more pages (the snapshot was empty or had fewer items than `PAGE_SIZE`)
- TanStack Query flattens pages with `data.pages.flatMap()` for rendering
- For infinite scroll, attach an `IntersectionObserver` to a sentinel element at the bottom of the list and call `fetchNextPage()` when it becomes visible
