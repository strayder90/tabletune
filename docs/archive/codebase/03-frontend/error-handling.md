# Frontend Error Handling

## Purpose
Describes how the client surfaces errors to users. Audience: developers implementing error states, notifications, and validation feedback. This is the user-facing counterpart to [Backend Error Handling](../../../codebase/04-backend/error-handling.md), which covers service-layer normalization.

## Overview
The app uses shared error components, inline validation, toast notifications, and permission-denied states. Query and mutation failures are rendered through these elements rather than a global boundary. There is no React error boundary and no remote error reporting SDK.

| Mechanism | Location | Use |
|---|---|---|
| Error display | `src/modules/app/components/ErrorState.tsx`, `ErrorDialog.tsx`, `GlobalErrorModal.tsx` | Full-page, dialog, and global feedback |
| Message normalization | `src/modules/app/utils/errorMessages.ts` (`getErrorMessage`) | Converts errors to display text |
| Notifications | `src/modules/app/hooks/usePermissionDeniedNotification.ts` | Permission-denied notices |
| Inline validation | Form schemas and hooks | Field-level feedback |

## Architecture
`PermissionGuard` renders an inline "No access" state for denied routes, while `Can` hides unauthorized controls from the DOM. Service errors are normalized in the service layer and then formatted for display by `getErrorMessage`. Toast notifications from `react-toastify` appear in settings and account flows. `AppUpdateNotification` and `useAppUpdate` handle update prompts rather than runtime errors.

## Implementation Details
`ErrorState` is the shared empty/error panel used by guards and pages; `ErrorDialog` and `GlobalErrorModal` provide modal feedback. `usePermissionDeniedNotification` produces a user notice when a capability check fails. Form errors surface inline from React Hook Form and Zod validation. TanStack Query exposes `error` results on query hooks, and mutation hooks surface failures to the calling UI. No component in `src/` implements `componentDidCatch`, `getDerivedStateFromError`, or an equivalent error boundary, and no remote monitoring SDK is present.

## Source Code References
- `src/modules/app/components/ErrorState.tsx` (`ErrorState`) — shared error panel.
- `src/modules/app/components/GlobalErrorModal.tsx` (`GlobalErrorModal`) — global modal feedback.
- `src/modules/app/utils/errorMessages.ts` (`getErrorMessage`) — message formatting.
- `src/modules/app/hooks/usePermissionDeniedNotification.ts` (`usePermissionDeniedNotification`) — denial notices.
- `src/modules/authorization/components/PermissionGuard.tsx` (`PermissionGuard`) — inline denial state.

## Dependencies and Relationships
Error presentation depends on normalized errors from [Backend Error Handling](../../../codebase/04-backend/error-handling.md) and on form validation in [Forms and Validation](forms-and-validation.md). Guards are described in [Routing](routing.md). Adjacent hub: [Backend and Server-Side Architecture](../../../codebase/04-backend/backend-overview.md).

## Important Considerations
A missing React error boundary is a confirmed gap: unexpected render exceptions are not contained by a dedicated component. No remote observability exists, so errors are only visible to the user or in local logs. Never expose raw service or Firebase error objects directly in the UI; route them through `getErrorMessage`. Because `PermissionGuard` misuse branches render blank output, denied or misconfigured routes can appear empty rather than showing an error state.

## Related Documentation
- [Section hub](frontend-overview.md) and [Global error handling guide](../../../features/global-error-handling.md).
- [Project documentation index](../../../index.md) and [Authorization page guide](../../../pages/AuthorizationPage.md).
- [Root agent instructions](../../../../AGENTS.md).

## Documentation Status

> **Status:** Partial
> **Scope covered:** Shared error UI, notifications, and inline query/validation feedback.
> **Verified against:** `src/modules/app/components/ErrorState.tsx` (`ErrorState`), `src/modules/app/utils/errorMessages.ts` (`getErrorMessage`)
> **Not covered / gaps:** No React error boundary; no remote error reporting; `PermissionGuard` misuse renders blank output.
