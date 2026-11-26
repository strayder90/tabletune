import {useCallback, useRef} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {useCreateUser, useUser} from '@/hooks/users.hooks';
import {roleKeys} from '@/hooks/queryKeys';
import * as rolesService from '@/services/roles';
import type {User} from '@redux/authentication/types';
import type {EnsureOwnerUserDocReturn, OwnerBootstrapUserInput} from '@modules/venues/types';

/**
 * Non-destructive owner user-doc bootstrap shared by `/venues` and `/onboarding`.
 *
 * The profile READ decides the write: a resolved `AppUser` is a true no-op
 * (no create, no update, no role seed, no `updatedAt` stamp), so names saved on
 * the Account page survive logout/login. Only a resolved absent document is
 * created once per mount, with the owner uid as both document id and org id.
 *
 * An unresolved/failed read returns false without setting any decision lock,
 * so a later read or a remount can still bootstrap. Default org roles are
 * seeded only after the create succeeds (the rules require a role-bearing
 * caller); seeding failures are swallowed because `useRoleSeed` retries them.
 */
export function useEnsureOwnerUserDoc(user: User | null): EnsureOwnerUserDocReturn {
    const profileQuery = useUser(user?.uid);
    const createUser = useCreateUser();
    const queryClient = useQueryClient();
    const creationAttempted = useRef(false);

    return useCallback((): boolean => {
        if (!user?.uid || !profileQuery.isSuccess || profileQuery.data === undefined) {
            return false;
        }

        const uid = user.uid;

        if (profileQuery.data !== null) {
            return true;
        }

        if (creationAttempted.current) {
            return true;
        }

        creationAttempted.current = true;

        const input: OwnerBootstrapUserInput = {
            uid,
            organizationId: uid,
            firstName: 'Venue',
            lastName: 'Owner',
            email: user.email ?? '',
            role: 'venue_owner',
        };
        const {uid: userId, ...data} = input;

        createUser.mutate(
            {userId, data},
            {
                onSuccess: () => {
                    void rolesService
                        .ensureOrgDefaultRoles(userId, userId)
                        .then(() => queryClient.invalidateQueries({queryKey: roleKeys.all}))
                        .catch(() => undefined);
                },
            }
        );

        return true;
    }, [user, profileQuery.isSuccess, profileQuery.data, createUser, queryClient]);
}
