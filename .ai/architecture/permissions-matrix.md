# Permissions Matrix (MVP)

> Defines role-based access control for Tabletune. This matrix is the source of truth for who can do what.
> Roles are not yet implemented — the app currently has authenticated/unauthenticated only. This document guides all future permission-related work.

## Terminology

- **Venue** — The general operational unit. A venue can be a nightclub, restaurant, catering event space, bar, lounge, or any hospitality venue.
- **Club** — One specific type of venue. The codebase may still use `clubId` in some places, but conceptually it represents a `venueId`.

## Role Hierarchy

```
super_admin            — Platform owner, global access across all venues
└── venue_owner         — Owns 1-4 venues, full access within their venues
    └── manager        — Manages daily operations for one specific venue
        ├── hostess    — Manages guest seating and table assignments (per venue)
        ├── waiter     — Serves tables, updates order status (per venue)
        └── security   — Manages entry, capacity monitoring (per venue)
```

### Key concept: venue ownership

- A `venue_owner` authenticates once and can access all their venues
- Staff (manager, hostess, waiter, security) are assigned to exactly **one** venue
- The `venue_owner` sees a venue switcher on login and selects which venue to manage
- All data (tables, reservations, staff, activity logs) is scoped by `venueId`
- `super_admin` sees all venues across all owners

## Permission Matrix

| Action                    | super_admin | venue_owner | manager | hostess | waiter | security |
|---------------------------|-------------|------------|---------|---------|--------|----------|
| Manage venues (platform)  | ✅           | ❌          | ❌       | ❌       | ❌      | ❌        |
| Switch venue              | ✅           | ✅          | ❌       | ❌       | ❌      | ❌        |
| Manage staff              | ✅           | ✅          | ✅       | ❌       | ❌      | ❌        |
| Configure tables          | ✅           | ✅          | ✅       | ❌       | ❌      | ❌        |
| Create reservations       | ✅           | ✅          | ✅       | ✅       | ❌      | ❌        |
| Edit reservations         | ✅           | ✅          | ✅       | ✅       | ❌      | ❌        |
| Cancel reservations       | ✅           | ✅          | ✅       | ✅       | ❌      | ❌        |
| Check in guests           | ✅           | ✅          | ✅       | ✅       | ❌      | ✅        |
| View assigned tables      | ✅           | ✅          | ✅       | ✅       | ✅      | ❌        |
| View all tables           | ✅           | ✅          | ✅       | ✅       | ❌      | ❌        |
| View activity logs        | ✅           | ✅          | ✅       | ❌       | ❌      | ❌        |
| View guest security notes | ✅           | ✅          | ✅       | ❌       | ❌      | ✅        |

### Notes on the matrix

- **"Switch venue"** — Only super_admin and venue_owner can change which venue they are managing. Staff are bound to a single venue.
- **"Manage staff"** — manager can manage staff (hostess, waiter, security) within their own venue only. venue_owner manages managers across their venues.
- **"Manage venues"** — Only super_admin can create/delete venues. venue_owner can edit their own venues' profile.

## Data Model Implications

```
User
  ├── role: super_admin | venue_owner | manager | hostess | waiter | security
  ├── (if venue_owner) ownedVenues: [venueId, venueId, ...]
  └── (if staff) venueId: assigned venue

Venue
  ├── venueId
  ├── name
  ├── type: "nightclub" | "restaurant" | "catering" | "bar" | "lounge" | "other"
  ├── ownerId (references venue_owner)
  ├── address
  ├── createdAt, updatedAt

Every business document (tables, reservations, activity logs)
  └── venueId — scopes all data to the venue
```

## Rules

1. **Least privilege** — Users must only see what they need and edit what they are allowed to. Permission leakage is a CRITICAL issue.
2. **Multi-venue isolation** — All business data is scoped by `venueId`. super_admin operates globally. venue_owner operates across their owned venues. Staff operate within their assigned venue only.
3. **Permission checks happen server-side** — Frontend UI hides/show actions based on role, but the backend (Firestore rules / Cloud Functions) is the authoritative enforcement layer.
4. **When implementing a feature** — Check this matrix first. Every action in the matrix corresponds to a UI element, API endpoint, or route. If a role has ❌, the action must be hidden or disabled for that role.
