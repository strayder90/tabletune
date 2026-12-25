# Feature: Global Error Handling

> Last verified: 2026-11-21 (full docs↔code audit)

## Scope

The app has one **global** error surface: an access-denied modal for TanStack Query cache updates that settle with a
Firestore permission-denied error. It is intentionally narrow.

- It does **not** replace page-level `ErrorState` for generic load failures, empty data, retryable venue errors, or form
  validation errors.
- It does **not** subscribe directly to Firebase SDK errors; services wrap SDK failures in `FirestoreServiceError`, and
  the hook inspects the query cache.
- App-update prompts are a separate surface ([App Update](../pages/app-update.md)).

## Runtime Flow

```
Firestore service throws FirestoreServiceError('permission-denied')
  → TanStack Query query settles as error
  → query-cache 'updated' event
  → usePermissionDeniedNotification() sets the surfaced error
  → GlobalErrorModal renders ErrorDialog "Access denied"
  → "Go to Dashboard" dismisses + navigates to /dashboard (replace)
```

`GlobalErrorModal` is mounted once in `src/App.tsx`, beside `AppUpdateNotification` and after `TabletuneRouter`.

## Trigger Rules

| Situation                                                        | Result                                                          |
|------------------------------------------------------------------|-----------------------------------------------------------------|
| Query update settles with `permission-denied` or `firestore/permission-denied` | Modal opens once for that query hash                 |
| Same query retries while the error is still surfaced              | Deduped; the modal does not flicker or re-trigger                |
| Cached failure from a previous session                            | Does **not** surface until the query fails again                |
| The visitor's own account is turned off                           | No modal: `AccountOffScreen` explains it, and the modal would cover its Log Out button |
| Non-permission error (`not-found`, `unavailable`, etc.)            | No global modal; page-level error handling applies              |
| Dismiss / "Go to Dashboard"                                       | Clears the error and query hash, so a later denial can surface  |

The dialog uses `getErrorMessage(error)`, which maps permission denial to "You do not have permission to perform this
action." There is no Cancel action and backdrop clicks do not dismiss it; the only escape is "Go to Dashboard".

## Files

| File                                                             | Purpose                                                      |
|------------------------------------------------------------------|--------------------------------------------------------------|
| `src/App.tsx`                                                    | Mounts `GlobalErrorModal` once at the root                   |
| `src/modules/app/components/GlobalErrorModal.tsx`                | Root-level access-denied dialog                              |
| `src/modules/app/hooks/usePermissionDeniedNotification.ts`       | Query-cache observer + dedupe state                          |
| `src/modules/app/components/ErrorDialog.tsx`                     | Shared dialog chrome                                         |
| `src/modules/app/utils/errorMessages.ts`                         | User-friendly error-code mapping                             |
| `src/services/errors.ts`                                         | `FirestoreServiceError` + `isPermissionDeniedError` guard    |

## Tests

| Suite                                                                       | Covers                                                      |
|-----------------------------------------------------------------------------|-------------------------------------------------------------|
| `src/modules/app/__tests__/components/GlobalErrorModal.test.tsx`            | Render gating, message, navigation, backdrop, re-triggering |
| `src/modules/app/__tests__/hooks/usePermissionDeniedNotification.test.tsx`  | Cache subscription, raw/prefixed codes, dedupe, dismiss     |
| `src/modules/app/utils/__tests__/errorMessages.test.ts`                     | Error-code → copy mapping                                   |

## Known Limitations

- The observer reacts to cache **updates**, so a failure already cached before the app mounted stays silent.
- The global modal is specific to permission denial; it is not a toast system. Crashed pages are caught by `AppErrorBoundary` in `TabletuneRouter`.
- Page-level `ErrorState` still owns retry affordances for ordinary load failures.
