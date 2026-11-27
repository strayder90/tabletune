import {useEffect, useRef} from 'react';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useEnsureOwnerUserDoc} from '@modules/venues/hooks/useEnsureOwnerUserDoc';
import type {Venue} from '@/types/firestore';

/**
 * Venue gate for the shared owner bootstrap (rules need getUserRole() /
 * getUserOrgId()). Fires only for a signed-in user with at least one venue.
 * The one-shot lock is uid-keyed and is set ONLY when the guard actually
 * resolved (`present` or `create-attempted`) — an unresolved read stays
 * retryable, and a mid-session uid switch re-enters the guard. The shared hook
 * owns the create-if-absent write and never overwrites an existing profile.
 */
export function useEnsureOwnerDoc(venues: Venue[] | undefined): void {
    const user = useAppSelector(selectUser);
    const ensureOwnerUserDoc = useEnsureOwnerUserDoc(user);
    const resolvedForUid = useRef<string | null>(null);

    useEffect(() => {
        if (!user?.uid || !venues || venues.length === 0) {
            return;
        }

        if (resolvedForUid.current === user.uid) {
            return;
        }

        const status = ensureOwnerUserDoc();

        if (status !== 'unresolved') {
            resolvedForUid.current = user.uid;
        }
    }, [user, venues, ensureOwnerUserDoc]);
}
