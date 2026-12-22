# Forms and Validation

## Purpose
Explains how forms are declared and validated in the client. Audience: developers adding or modifying form screens and dialogs.

## Overview
Forms use React Hook Form 7 with Zod 4 schemas, but validation wiring is not uniform. A custom resolver is used by the event and reservation dialogs; other forms validate manually in their submit handlers. Schemas are co-located with their modules under `forms/` or `validation/`.

| Form area | Schema file | Symbol |
|---|---|---|
| Sign-in | `src/modules/authorization/forms/loginSchema.ts` | `loginSchema` |
| Venue creation | `src/modules/venues/forms/createVenueSchema.ts` | `createVenueSchema` |
| Floor map | `src/modules/floors/forms/floorMapSchema.ts` | `floorMapSchema` |
| Event | `src/modules/events/validation/eventFormSchema.ts` | `eventFormSchema` |
| Role | `src/modules/permissions/forms/roleFormSchema.ts` | `roleFormSchema` |
| Account and settings | `src/modules/settings/forms/` | `accountFormSchema`, `changeEmailSchema`, `changePasswordSchema`, `generalPreferencesSchema` |

## Architecture
Each feature module owns its schemas and form hooks, keeping validation rules next to the UI that consumes them. Form hooks such as `useLoginForm`, `useCreateVenueForm`, `useRoleForm`, and the settings form hooks coordinate React Hook Form state with service calls. Zod schemas define field-level constraints and are reused by mapping utilities that convert between form values and Firestore models.

## Implementation Details
The custom resolver at `src/utils/zodResolver.ts` is used by `EventFormDialog` and `ReservationFormDialog`, as noted in `AGENTS.md`. Other forms perform manual validation inside `onSubmit` rather than through a shared resolver. `eventMapper.ts` converts between `Event` documents and `EventFormValues`, defaulting missing status to `draft`. `roleMapper.ts` and `roleStats.ts` support the role form and permission catalog. Zod 4 top-level validators are preferred over chained string validators. Reservation form UX values such as `free`, `reserved`, and `occupied` are translated to lifecycle statuses on write.

## Source Code References
- `src/utils/zodResolver.ts` — custom resolver used by two dialogs.
- `src/modules/events/validation/eventFormSchema.ts` (`eventFormSchema`) — event validation.
- `src/modules/events/utils/eventMapper.ts` (`eventToFormValues`) — form/document mapping.
- `src/modules/authorization/forms/loginSchema.ts` (`loginSchema`) — sign-in validation.
- `src/modules/permissions/forms/roleFormSchema.ts` (`roleFormSchema`) — role validation.

## Dependencies and Relationships
Forms consume types from [State Management](state-management.md) and submit through hooks described in [Hooks](hooks.md). Error display is covered by [Frontend Error Handling](error-handling.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
Do not assume a universal resolver pattern: verify each form before documenting it. Sources conflict on this point — `AGENTS.md` states the custom resolver is used by the event and reservation dialogs only, while other forms validate manually; source inspection confirms the resolver file exists but did not re-verify every form. Zod 4 syntax differs from Zod 3, so prefer top-level validators. Reservation status mapping is intentional and documented as a known issue in the legacy notes.

## Related Documentation
- [Section hub](frontend-overview.md) and [Forms stack guide](../../../stack/forms.md).
- [Project documentation index](../../../index.md) and [Reservation page guide](../../../pages/reservations.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Form libraries, schemas, resolver split, and form/document mapping.
> **Verified against:** `src/utils/zodResolver.ts`, `src/modules/events/validation/eventFormSchema.ts` (`eventFormSchema`)
> **Not covered / gaps:** Resolver usage verified only for the event and reservation dialogs; other forms validate manually.
