# Page: Guest Profiles

> Last verified: 2026-11-27 (collection name reconciled with service/config; optional guest email collect-on-reservation verified)

## Purpose
Guest profile management with phone-based auto-dedup (ADR-012). Staff-only tool — guests never self-register. Data layer only — no dedicated UI page yet.

## Route
- (data layer only — no UI page)

## Data Flow

### Inputs
- **Firestore collection:** `guestProfiles/` (the original planning name was `guest_profiles`)
- **Services:** `src/services/guests.ts`
- **Hooks:** `src/hooks/guests.hooks.ts`
- **Query keys:** `guestKeys` in `src/hooks/queryKeys.ts`

### Outputs
- Guest created with phone-based dedup via `findOrCreateGuest()`, carrying the reservation dialog's optional email (`''` when blank)
- Direct CRUD via `createGuest()`, `updateGuest()`, `deleteGuest()`

## Types

```typescript
export type GuestTag = 'VIP' | 'Influencer' | 'Regular' | 'High Spender';

export interface GuestProfile {
    id: string;
    organizationId: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    notes: string;
    tags: GuestTag[];
    createdAt: string;
    updatedAt: string;
}
```

## Business Rules
1. **Phone-based dedup (ADR-012):** `findOrCreateGuest()` checks `getGuestByPhone(orgId, phone)` first — returns existing ID if found, creates new doc otherwise
2. **Staff-only creation:** No guest self-registration — all guest profiles are created by venue staff
3. **Organization-scoped:** Guest profiles are isolated by `organizationId`
4. **Race window:** Firestore has no unique constraint — concurrent `findOrCreateGuest` calls could create duplicates for the same phone number. Production hardening requires a Phone→guestId shadow collection with security rule enforce-unique constraint
5. **Tags are optional:** `tags` field is included in `CreateGuestProfileInput` but defaults to empty array in service
6. **Email collected on reservations:** the shared `ReservationFormDialog` collects an optional Email beside Phone on create, wait-list create, and edit. Blank/whitespace-only input is valid and normalized to `''`; a non-empty value must pass `z.email()`. Every new profile stores `email` (`''` when blank); on a phone match only a **non-empty trimmed** email is written. Edit prefills from the stored guest address (`''` when absent), writes `email: ''` when the operator deliberately clears it, and omits an unchanged address
7. **Email never dedups:** ADR-012 phone dedup is unchanged — email is not a lookup field and no email-based search exists

## Service Functions

| Function | Returns | Notes |
|---|---|---|
| `getGuest(id)` | `GuestProfile \| null` | Doc ID lookup |
| `getGuestsByOrganization(orgId)` | `GuestProfile[]` | All guests for org |
| `getGuestByPhone(orgId, phone)` | `GuestProfile \| null` | Phone-based dedup lookup |
| `createGuest(data)` | `string` (new ID) | Auto-ID via `addDoc` |
| `findOrCreateGuest(data)` | `string` (existing or new ID) | Phone-based dedup; writes non-empty trimmed email on a match, ignores blank email |
| `updateGuest(id, data)` | `void` | Partial update |
| `deleteGuest(id)` | `void` | |

## Hooks

| Hook | Type | Input | Returns | Invalidates |
|---|---|---|---|---|
| `useGuest` | Query | `guestId` | `GuestProfile \| null` | — |
| `useGuestsByOrganization` | Query | `orgId` (+ optional `{refetchInterval}` for polling, e.g. dashboard feed) | `GuestProfile[]` | — |
| `useGuestByPhone` | Query | `{orgId, phone}` | `GuestProfile \| null` | — |
| `useCreateGuest` | Mutation | `CreateGuestProfileInput` | `string` | `guestKeys.all` |
| `useFindOrCreateGuest` | Mutation | `CreateGuestProfileInput` | `string` | `guestKeys.all` |
| `useUpdateGuest` | Mutation | `{guestId, data}` | `void` | `guestKeys.detail` + `all` |
| `useDeleteGuest` | Mutation | `guestId` | `void` | `guestKeys.all` |

## Edge Cases
- **Duplicate phone (race):** `findOrCreateGuest` has a race window — two concurrent calls could create two guests with the same phone
- **No guests:** `getGuestsByOrganization` returns `[]` when no guests exist
- **Phone not found:** `getGuestByPhone` returns `null` — triggers guest creation in dedup flow
- **Partial update:** `updateGuest` only changes provided fields
- **Blank email preservation:** on a phone match, blank/whitespace-only or absent email is omitted from the update, so a stored address survives; edit mode writes `''` only when the operator deliberately clears it

## Dependencies

| Type | File | Purpose |
|---|---|---|
| Service | `src/services/guests.ts` | Firestore CRUD + dedup |
| Hooks | `src/hooks/guests.hooks.ts` | TanStack Query hooks |
| Types | `src/types/firestore.ts` | `GuestProfile`, `GuestTag`, input types |
| Query keys | `src/hooks/queryKeys.ts` | `guestKeys` factory |
