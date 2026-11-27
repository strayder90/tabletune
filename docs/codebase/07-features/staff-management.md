# Staff Management

## Purpose

This page describes staff listing, creation, editing, and details. It is written for developers working on user accounts and for reviewers checking role assignment and account-creation safety.

## Overview

`StaffPage` lists users in the current organization with search and filters. New accounts are created through the Identity Toolkit REST API rather than the client SDK signup method, so an administrator's active session is not replaced.

| Route | Operation |
|---|---|
| `admin/staff` | List (`staff:READ`) |
| `admin/staff/add` | Create |
| `admin/staff/:staffId/edit` | Update |
| `admin/staff/:staffId/details` | Details |

## Architecture

Staff operations flow through `src/services/users.ts` and `src/hooks/users.hooks.ts`. Role assignment uses `AppUser.roleId` pointing to a same-org role, with `AppUser.role` as a coarse pivot. `findDefaultRoleByKind` supplies the seeded role when none is chosen.

## Implementation Details

1. **Entry point:** `admin/staff` (plus `/add`, `/:staffId/edit`, `/:staffId/details`) renders `StaffPage` (`src/modules/staff/pages/StaffPage.tsx`). The shared `CreateStaffDialog` collects an optional Phone Number beside Role in both create and edit modes; `StaffPage` maps `AppUser.phoneNumber ?? null` into `StaffMember` and forwards `phoneNumber` into both `CreateAppUserInput` and `UpdateAppUserInput`.
2. **Components:** `StaffCard`, `StaffTable`, `StaffSearch`, `StaffFilters`, `CreateStaffDialog`, `StaffDetailsModal`.
3. **Hooks / state:** `useUsersByOrganization`, `useCreateUserAccount`, Redux `selectUser`; query keys `userKeys`, `roleKeys`. The dialog's local form state holds the phone as a string so it can be cleared; the pure normalizer in `src/modules/staff/utils/phoneNumber.ts` converts it to `string | null` at submit (blank/whitespace/invalid → `null`, otherwise trimmed original notation with 7–15 digits).
4. **Services called:** `src/services/users.ts` (`getUsersByOrganization`, `createUser`, `createUserAccount`, `updateUser`, `deleteUser`), `src/services/roles.ts` (`findDefaultRoleByKind`).
5. **Collections accessed:** `users` and `roles`.
6. **Authorization checks:** `PermissionGuard` gates staff READ; rules gate user writes with `can('staff', 2|4|8)` plus `roleIdIsOrgOwned` and self-update immutability.
7. **Post-success behaviour:** `createUserAccount` performs the REST create then writes the `users` doc; `userKeys` are invalidated after mutations.
8. **Error handling:** `CreateStaffDialog` uses `validateForm`, `computeEditDirty`, and `EDIT_DIRTY_FIELDS` for inline validation; service errors surface through app error components. Phone Number has no validation branch: it is not in `FormErrors`, `validateForm`, or create gating. Edit pre-fills from `staff.phoneNumber ?? ''`, includes the phone in dirty detection, and writes `null` when the operator clears it; the stable-id guard keeps a refetch from clobbering unsaved phone text.
9. **Responsive filters:** `StaffPage` renders the shared `StaffFilters` bar at `sm+`; below `sm` a 44px-tall, label-only Filters trigger (Tune + chevron icons, no helper caption or active dot) opens a bottom sheet that mounts the same component with `sheetMode` (Add User hidden, Venue/Role inline in one equal-width row as native OS/touch `<select>` pickers with compact tokens and no custom MUI menu, portaled popup, or glass surface), while the permission-gated Add User button stays in the header tools row. The desktop/tablet MUI `Select` bar is unchanged. Interaction details are owned by [Pages: Staff](../../pages/staff.md).

## Source Code References

- `src/modules/staff/pages/StaffPage.tsx` (`StaffPage`)
- `src/modules/staff/components/StaffFilters.tsx` (`StaffFilters`)
- `src/modules/staff/components/CreateStaffDialog.tsx` (`CreateStaffDialog`, `computeEditDirty`)
- `src/modules/staff/utils/phoneNumber.ts` (`normalizePhoneNumber`)
- `src/services/users.ts` (`createUserAccount`)
- `src/services/roles.ts` (`findDefaultRoleByKind`)
- `src/hooks/users.hooks.ts` (`useUsersByOrganization`)

## Dependencies and Relationships

Staff role assignment depends on [Roles and Permissions](../07-features/roles-and-permissions.md) and the security rules in [Roles and Permissions (Security)](../06-auth-and-security/roles-and-permissions.md). External reference is [Pages: Staff](../../pages/staff.md).

## Important Considerations

- The Identity Toolkit REST endpoint is used deliberately to avoid firebase-js-sdk issue #1513 session hijacking.
- Rules create gate `can('staff',2)` can allow a same-org actor with staff CREATE to create org-mate users; accepted deferred finding.
- `STAFF_ROLE_LABELS` and `STAFF_STATUS_LABELS` provide display labels; role ids remain the durable value.
- No signup UI exists; this is the only account-creation path beyond the auth service helper.

## Related Documentation

- [Pages: Staff](../../pages/staff.md)
- [Roles and Permissions](../07-features/roles-and-permissions.md)
- [Authentication](../06-auth-and-security/authentication.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Staff CRUD, account creation, role assignment, validation, optional phone collection/normalization, and responsive filter controls.
> **Verified against:** `src/services/users.ts` (`createUserAccount`), `src/modules/staff/components/CreateStaffDialog.tsx` (`CreateStaffDialog`), `src/modules/staff/utils/phoneNumber.ts` (`normalizePhoneNumber`), `src/modules/staff/components/StaffFilters.tsx` (`StaffFilters`), `src/modules/staff/pages/StaffPage.tsx` (`StaffPage`)
> **Not covered / gaps:** Rules create-gate breadth is a deferred finding.
