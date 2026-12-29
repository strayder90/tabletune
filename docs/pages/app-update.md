# PWA Update Notification

> Last verified: 2026-08-11

> User-facing service worker update notification that alerts when a new version of Table Tune is deployed.

## Purpose

Notifies users when a new version of the app is deployed so they can update to get the latest features and fixes immediately. Without this, service worker updates happen silently behind the scenes, and users may not see the new version until their next manual refresh.

## Trigger Points

| Condition                                  | Behavior                                                                                           |
|--------------------------------------------|----------------------------------------------------------------------------------------------------|
| **New build deployed** (SW detects update) | A fixed-position banner appears at the top of the screen                                           |
| **User clicks "Update Now"**               | Service worker activates the new version and reloads the page                                      |
| **User clicks "Later"**                    | Banner is dismissed; the update remains queued and will be applied on next approval or page reload |
| **No update available**                    | Nothing renders (null render)                                                                      |

## Update Banner Layout

```
┌──────────────────────────────────────────────────┐
│  🔄Application Updated                          │
│  A new version of TableTune is available.        │
│                    [Later] [Update Now]          │
└──────────────────────────────────────────────────┘
```

- **Position**: Fixed to the top on mobile (full width), centered with rounded corners on desktop (max 480px)
- **Backdrop**: Blur effect with gradient background and subtle border
- **Z-index**: 9999 to always remain above other content

## Behavior

- **Only shows once per page session** per update detection — after dismissing "Later", it won't re-prompt until the SW detects another update
- **Responsive**: Full-width edge-to-edge on mobile (<600px), floating rounded card on desktop (≥600px)
- **Accessible**: `role='dialog'` and `aria-label='Application update available'` for screen readers

## Technical Implementation

### Files

| File                                                   | Role                                                             |
|--------------------------------------------------------|------------------------------------------------------------------|
| `src/modules/app/hooks/useAppUpdate.ts`                | Wraps `useRegisterSW()` from `virtual:pwa-register/react`        |
| `src/modules/app/components/AppUpdateNotification.tsx` | MUI Paper-based banner UI                                        |
| `src/App.tsx`                                          | Renders the component (wired into provider tree)                 |
| `src/vite-env.d.ts`                                    | Type reference `/// <reference types="vite-plugin-pwa/react" />` |

### Key Configuration

**`vite.config.ts`** — `registerType: 'prompt'` (changed from `'autoUpdate'`):
- `'autoUpdate'` — SW updates silently, users never notified
- `'prompt'` — SW waits for `updateServiceWorker(true)` call, giving the UI control

### Hook: `useAppUpdate`

```typescript
export function useAppUpdate(): UseAppUpdateResult {
    // Wraps useRegisterSW() from virtual:pwa-register/react
}
```

Returns:
- `needRefresh: boolean` — true when a new SW is waiting
- `updateServiceWorker: () => Promise<void>` — activates the new SW and reloads the page
- `closePrompt: () => void` — dismisses the notification

### Component: `AppUpdateNotification`

- Renders nothing when `needRefresh` is false
- Renders a Paper dialog with gradient/blur background when an update is available
- Two action buttons: "Later" (dismiss) and "Update Now" (activate + reload)
- Mobile-first responsive layout: column-reverse on small screens (Later on top)

### Service Worker Lifecycle

1. User visits app → SW installs, precaches the code, logos and Latin fonts (not the icons, screenshots and Cyrillic font)
2. Build team deploys new version → user gets new SW detected
3. `needRefresh` becomes `true` → UI shows update banner
4. User approves → `updateServiceWorker(true)` posts `SKIP_WAITING` → SW activates → page reloads
5. On reload, new SW takes control serving new assets

## Dependencies

- `vite-plugin-pwa@^1.2.0` (resolved 1.3.0) — provides `virtual:pwa-register/react` module
- `workbox-window` (devDependency) — peer dependency for `virtual:pwa-register/react`

## Future Plans

- Add periodic SW update checking via `r?.update()` in `onRegisteredSW` callback (already wired)
- Consider showing a progress indicator during the update activation
- Possibly persist "Later" preference in Redux to reduce notification fatigue (not currently needed for MVP)
