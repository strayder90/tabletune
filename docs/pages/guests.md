# Page: Guest Profiles

> Last verified: 2026-11-27 (nullable `phoneNumber` dedup key and operator-run migration scripts verified; collection name reconciled with service/config; optional guest email collect-on-reservation verified)

## Purpose
Guest profile management with `phoneNumber`-based auto-dedup (ADR-012). Staff-only tool — guests never self-register. Data layer only — no dedicated UI page yet.

## Route
- (data layer only — no UI page)

## Data Flow

### Inputs
- **Firestore collection:** `guestProfiles/` (the original planning name was `guest_profiles`)
- **Services:** `src/services/guests.ts`
- **Hooks:** `src/hooks/guests.hooks.ts`
- **Query keys:** `guestKeys` in `src/hooks/queryKeys.ts` (`byOrganizationWithPhone(orgId, phoneNumber)` uses a `'phoneNumber'` cache segment; the `guestKeys.all` root remains `['guest_profiles']`)

### Outputs
- Guest created with nullable `phoneNumber`-based dedup via `findOrCreateGuest()`, carrying the reservation dialog's optional email (`''` when blank); blank/whitespace/null numbers are stored as `null` and never dedup
- Direct CRUD via `createGuest()`, `updateGuest()`, `deleteGuest()`

## Types

```typescript
export type GuestTag = 'VIP' | 'Influencer' | 'Regular' | 'High Spender';

export interface GuestProfile {
    id: string;
    organizationId: string;
    firstName: string;
    lastName: string;
    phoneNumber: string | null;
    email: string;
    notes: string;
    tags: GuestTag[];
    createdAt: string;
    updatedAt: string;
}
```

## Business Rules
1. **Nullable `phoneNumber` dedup (ADR-012):** `findOrCreateGuest()` checks `getGuestByPhone(orgId, phoneNumber)` first only when the trimmed number is non-blank — returns the existing ID if found, creates a new doc otherwise. A non-blank value that differs from the stored number updates the match; blank/whitespace/null input skips the lookup and always creates a fresh profile with `phoneNumber: null`
2. **Staff-only creation:** No guest self-registration — all guest profiles are created by venue staff
3. **Organization-scoped:** Guest profiles are isolated by `organizationId`; the dedup lookup is org-scoped too
4. **Race window:** Firestore has no unique constraint — concurrent `findOrCreateGuest` calls could create duplicates for the same `phoneNumber`. Production hardening requires a Phone Number → guestId shadow collection with a security-rule enforce-unique constraint
5. **Tags are optional:** `tags` field is included in `CreateGuestProfileInput` but defaults to empty array in service
6. **Email collected on reservations:** the shared `ReservationFormDialog` collects an optional Email with Phone Number on create, wait-list create, and edit. Blank/whitespace-only input is valid and normalized to `''`; a non-empty value must pass `z.email()`. Every new profile stores `email` (`''` when blank); on a `phoneNumber` match only a **non-empty trimmed** email is written. Edit prefills from the stored guest address (`''` when absent), writes `email: ''` when the operator deliberately clears it, and omits an unchanged address. A blank phone number on edit clears the stored `phoneNumber` to `null`
7. **Email never dedups:** ADR-012 `phoneNumber` dedup is unchanged — email is not a lookup field and no email-based search exists
8. **Operator-run migration:** existing `phone` values are renamed by `scripts/migrate-guest-profiles-phone-number.mjs` (dry-run by default, `--apply` to write). The app never backfills on startup; deploy the renamed composite index before applying the migration
9. **The name is also on every booking:** `reservations.guestName` holds first and last name, so that a list shows names without reading a profile for each row. After a new name `updateGuest()` copies it to the bookings of this guest from yesterday on, one after the other (`renameGuestOnBookings()`), without waiting for it. Older bookings, and guests who are more than an hour late, keep the name they were made with. Bookings from before 29 December 2026 have no `guestName`; the app reads their profiles, so no migration is needed

## Service Functions

| Function | Returns | Notes |
|---|---|---|
| `getGuest(id)` | `GuestProfile \| null` | Doc ID lookup |
| `getGuestsByIds(orgId, guestIds)` | `GuestProfile[]` | Only the asked ones, in groups |
| `getGuestByPhone(orgId, phoneNumber)` | `GuestProfile \| null` | Org-scoped `phoneNumber` dedup lookup |
| `createGuest(data)` | `string` (new ID) | Auto-ID via `addDoc`; trims `phoneNumber` and stores `null` when blank |
| `findOrCreateGuest(data)` | `string` (existing or new ID) | Non-blank `phoneNumber` dedup; writes non-empty trimmed email on a match, ignores blank email; blank number creates fresh |
| `updateGuest(id, data, editedBookingId?, seen?)` | `void` | Partial update; with `seen`, the guest as the form showed it, [nothing a colleague entered meanwhile is replaced unasked](reservations.md#two-people-change-one-booking); a new name is also copied to the bookings of this guest, see rule 9; an explicitly provided `phoneNumber` is normalized, blank becomes `null`, an omitted field is untouched |
| `deleteGuest(id)` | `void` | |

## Hooks

| Hook | Type | Input | Returns | Invalidates |
|---|---|---|---|---|
| `useGuest` | Query | `guestId` | `GuestProfile \| null` | — |
| `useBookingGuests` | Query | `orgId, bookings` | id and name of the guests of these bookings, taken from `guestName`. Reads a profile only where a booking has no name | — |
| `useGuestProfiles` | Query | `orgId, bookings` | the full profiles (phone, email, tags) of these guests, each cached on its own | — |
| `useGuestByPhone` | Query | `{orgId, phoneNumber}` (disabled when blank) | `GuestProfile \| null` | — |
| `useCreateGuest` | Mutation | `CreateGuestProfileInput` | `string` | `guestKeys.all` |
| `useFindOrCreateGuest` | Mutation | `CreateGuestProfileInput` | `string` | `guestKeys.all` |
| `useUpdateGuest` | Mutation | `{guestId, data, editedBookingId?, seen?}` | `void` | that guest + the lists |
| `useDeleteGuest` | Mutation | `guestId` | `void` | `guestKeys.all` |

## Edge Cases
- **Blank `phoneNumber`:** trimmed to `null` on create; `findOrCreateGuest` skips the lookup and always creates a fresh profile so null-numbered guests never collapse into one shared record
- **Blank `phoneNumber` on edit:** an explicitly provided blank value writes `phoneNumber: null`; omitting the field in `updateGuest` leaves the stored number untouched
- **Duplicate `phoneNumber` (race):** `findOrCreateGuest` has a race window — two concurrent calls could create two guests with the same number
- **Number not found:** `getGuestByPhone` returns `null` — triggers guest creation in dedup flow
- **Partial update:** `updateGuest` only changes provided fields
- **Blank email preservation:** on a `phoneNumber` match, blank/whitespace-only or absent email is omitted from the update, so a stored address survives; edit mode writes `''` only when the operator deliberately clears it

## Dependencies

| Type | File | Purpose |
|---|---|---|
| Service | `src/services/guests.ts` | Firestore CRUD + dedup |
| Hooks | `src/hooks/guests.hooks.ts` | TanStack Query hooks |
| Types | `src/types/firestore.ts` | `GuestProfile`, `GuestTag`, input types |
| Query keys | `src/hooks/queryKeys.ts` | `guestKeys` factory |
| Migration | `scripts/migrate-guest-profiles-phone-number.mjs` | Operator-run Admin SDK dry-run/apply rename of `phone` → `phoneNumber` |
| Migration helper | `scripts/phone-number-migration.mjs` | Shared dry-run planner, batching, counts, verification and CLI |
