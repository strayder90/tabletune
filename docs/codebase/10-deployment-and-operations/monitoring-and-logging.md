# Monitoring and Logging

## Purpose

This page describes the error-reporting facilities that exist in the app and the observability that does not. It is written for developers handling failures and for operators assessing what can be observed in production.

## Overview

There is no Sentry, Datadog, or other remote logging SDK in source. Error handling is local: every failure gets a stable code such as `TT-RES-001`, and customers can copy its details for support (see [Error catalog](../../engineering/error-catalog.md)). Firebase Analytics is configured by identifier but has no SDK initialization beyond app setup.

| Facility | State |
|---|---|
| Service error normalization | Implemented |
| Global error modal and inline states | Implemented |
| Permission-denied notification | Implemented |
| Remote error reporting | ABSENT |
| Speed for real users | Implemented with Firebase Performance Monitoring, see [Speed for real users](../../performance/real-users.md) |
| Firebase Analytics SDK init | Not found |

## Architecture

`src/services/errors.ts` provides `FirestoreServiceError`, `isFirestoreServiceError`, `isPermissionDeniedError`, and `mapToFirestoreServiceError`. `toAppError` in `src/utils/errors/appError.ts` turns each into what people read, and `describeError` into what support may see. The parts that show them are listed in [Error handling](../../engineering/error-handling.md). No central collection point receives these errors; a proposal for one is at the end of that page.

## Implementation Details

- Errors from services are normalized in `src/services/errors.ts` and surfaced by app-module components.
- `GlobalErrorModal` presents application-wide failures; `ErrorState` and `ErrorDialog` cover page- and dialog-level errors.
- `usePermissionDeniedNotification` reports gate denials to the user.
- `scripts/generate-build-info.mjs` provides build metadata, readable at `/build-info.json`. The Settings page shows the deployed version.
- Activity logs are an in-app audit collection, not an operational telemetry pipeline.
- Rules tests and unit tests produce local test output only.

## Source Code References

- `src/services/errors.ts` (`FirestoreServiceError`, `mapToFirestoreServiceError`)
- `src/modules/app/components/GlobalErrorModal.tsx` (`GlobalErrorModal`)
- `src/modules/app/hooks/usePermissionDeniedNotification.ts` (`usePermissionDeniedNotification`)
- `src/utils/errors/appError.ts` (`toAppError`), `src/utils/errors/describeError.ts` (`describeError`)
- `src/firebase/firebase.ts`

## Dependencies and Relationships

Error handling is shared by [Shared App Shell](../../features/shared-page-shell.md) and every feature page. Activity audit storage is covered in [Activity Logs](../../pages/activity-logs.md). External reference is [Global Error Handling](../../features/global-error-handling.md).

## Important Considerations

- Only waiting times are reported. Production failures are not centrally collected; diagnosis relies on user reports and local reproduction.
- A configured measurement identifier does not imply active analytics.
- Rules are emulator-verified in CI-style local runs, not monitored at runtime.
- The speed reports of Firebase Performance Monitoring are not a list of errors.
- An error reporting SDK would require new configuration and secret handling.

## Related Documentation

- [Error Handling](../../engineering/error-handling.md) and [Global Error Handling](../../features/global-error-handling.md)
- [Troubleshooting](../10-deployment-and-operations/troubleshooting.md)
- [Shared App Shell](../../features/shared-page-shell.md)

## Documentation Status

> **Status:** Implemented
> **Scope covered:** Local error handling, speed reports and confirmed absence of remote error reporting.
> **Verified against:** `src/services/errors.ts` (`FirestoreServiceError`), `src/modules/app/components/GlobalErrorModal.tsx` (`GlobalErrorModal`)
> **Not covered / gaps:** Remote error reporting is ABSENT.
