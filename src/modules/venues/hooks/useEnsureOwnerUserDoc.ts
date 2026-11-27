import {useCallback, useRef} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {useCreateUserIfAbsent, useUser} from '@/hooks/users.hooks';
import {roleKeys} from '@/hooks/queryKeys';
import * as rolesService from '@/services/roles';
import type {User} from '@redux/authentication/types';
import type {EnsureOwnerUserDocReturn, EnsureOwnerUserDocStatus, OwnerBootstrapUserInput} from '@modules/venues/types';

/**
 * Non-destructive owner user-doc bootstrap shared by `/venues` and `/onboarding`.
 *
 * The profile READ decides the write: a resolved `AppUser` is a true no-op
 * (no create, no update, no role seed, no `updatedAt` stamp), so names saved on
 * the Account page survive logout/login. Only a resolved absent document is
 * attempted once per uid, through the create-if-absent transaction helper —
 * duplicate hook instances with stale cache cannot overwrite each other.
 *
 * An unresolved/failed read returns `unresolved` without setting any decision
 * lock, so a later read or a remount can still bootstrap. A dispatched write
 * returns `create-attempted` (never `created`): only the mutation knows the
 * outcome, and default org roles are seeded only when it actually wrote the
 * document. Seeding failures are swallowed because `useRoleSeed` retries them.
 */
export function useEnsureOwnerUserDoc(user: User | null): EnsureOwnerUserDocReturn {
    const profileQuery = useUser(user?.uid);
    const createUserIfAbsent = useCreateUserIfAbsent();
    const queryClient = useQueryClient();
    const attemptedForUid = useRef<string | null>(null);

    return useCallback((): EnsureOwnerUserDocStatus => {
        if (!user?.uid || !profileQuery.isSuccess || profileQuery.data === undefined) {
            return 'unresolved';
        }

        const uid = user.uid;

        if (profileQuery.data !== null) {
            return 'present';
        }

        if (attemptedForUid.current === uid) {
            return 'create-attempted';
        }

        attemptedForUid.current = uid;

        const input: OwnerBootstrapUserInput = {
            uid,
            organizationId: uid,
            firstName: 'Venue',
            lastName: 'Owner',
            email: user.email ?? '',
            role: 'venue_owner',
        };

        createUserIfAbsent.mutate(
            {userId: uid, data: input},
            {
                onSuccess: (created: boolean) => {
                    if (!created) return;

                    void rolesService
                        .ensureOrgDefaultRoles(uid, uid)
                        .then(() => queryClient.invalidateQueries({queryKey: roleKeys.all}))
                        .catch(() => undefined);
                },
            }
        );

        return 'create-attempted';
    }, [user, profileQuery.isSuccess, profileQuery.data, createUserIfAbsent, queryClient]);
}
