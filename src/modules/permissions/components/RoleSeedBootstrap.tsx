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
 * Mounted once under the router. Session restoration starts before React mounts.
 */
function RoleSeedBootstrap(): null {
    useRoleSeed();

    return null;
}

export default RoleSeedBootstrap;
