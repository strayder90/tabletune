import {useEffect, useRef} from 'react';
import {useQueryClient} from '@tanstack/react-query';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useCreateUser} from '@/hooks/users.hooks';
import {roleKeys} from '@/hooks/queryKeys';
import * as rolesService from '@/services/roles';
import type {CreateAppUserInput, Venue} from '@/types/firestore';

/**
 * Ensures the venue owner has a user doc in Firestore.
 * Without this, rules cannot resolve getUserRole() / getUserOrgId().
 * Fires at most once per mount, and only once at least one venue exists.
 *
 * Also seeds the organization's default roles (Manager / Hostess / Staff) right
 * after the owner doc exists — the "new organization initialized" point. Each
 * org gets its own independent role documents (`roles/<orgId>:<kind>`), so the
 * default roles are ready before onboarding staff are created. Seeding is
 * create-if-absent and idempotent; failures are swallowed here because
 * `useRoleSeed` retries the same seeding on the Roles & Permissions page.
 */
export function useEnsureOwnerDoc(venues: Venue[] | undefined): void {
    const user = useAppSelector(selectUser);
    const createOwnerUser = useCreateUser();
    const queryClient = useQueryClient();
    const ownerDocAttempted = useRef(false);

    useEffect(() => {
        if (user?.uid && venues && venues.length > 0 && !ownerDocAttempted.current) {
            ownerDocAttempted.current = true;

            const ownerInput: CreateAppUserInput = {
                organizationId: user.uid,
                firstName: 'Venue',
                lastName: 'Owner',
                email: user.email ?? '',
                role: 'venue_owner',
            };
            createOwnerUser.mutate(
                {userId: user.uid, data: ownerInput},
                {
                    // Seed org default roles only AFTER the owner doc exists —
                    // the rules gate role creation on the caller having a role
                    // (venue_owner / manager), so ordering matters here.
                    onSuccess: () => {
                        void rolesService
                            .ensureOrgDefaultRoles(user.uid, user.uid)
                            .then(() => queryClient.invalidateQueries({queryKey: roleKeys.all}))
                            .catch(() => undefined);
                    },
                }
            );
        }
    }, [user, venues, createOwnerUser, queryClient]);
}
