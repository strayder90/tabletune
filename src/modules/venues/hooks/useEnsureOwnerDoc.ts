import {useEffect, useRef} from 'react';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useCreateUser} from '@/hooks/users.hooks';
import type {CreateAppUserInput, Venue} from '@/types/firestore';

/**
 * Ensures the venue owner has a user doc in Firestore.
 * Without this, rules cannot resolve getUserRole() / getUserOrgId().
 * Fires at most once per mount, and only once at least one venue exists.
 */
export function useEnsureOwnerDoc(venues: Venue[] | undefined): void {
    const user = useAppSelector(selectUser);
    const createOwnerUser = useCreateUser();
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
            createOwnerUser.mutate({userId: user.uid, data: ownerInput});
        }
    }, [user, venues, createOwnerUser]);
}
