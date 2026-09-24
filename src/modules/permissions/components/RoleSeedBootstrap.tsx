import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';

/**
 * Seeds the global permission catalog + THIS user's organization default roles
 * (Manager / Hostess / Staff) at app startup.
 *
 * Mounts `useRoleSeed` once app-wide (inside `BrowserRouter`, under both the
 * Redux `Provider` and the TanStack `QueryProvider`). The hook itself is
 * idempotent — org identity from the Firestore profile, admin-role gate,
 * uid-keyed one-shot — so re-mounts and the Roles & Permissions page trigger
 * never double-seed.
 *
 * Rendered as a sibling of `AuthStateBootstrap` in `main.tsx` and renders a
 * fragment, exactly like the auth bootstrap (no UI of its own).
 */
function RoleSeedBootstrap(): null {
    useRoleSeed();

    return null;
}

export default RoleSeedBootstrap;
