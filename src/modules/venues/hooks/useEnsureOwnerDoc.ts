import {useEffect, useRef} from 'react';

import {useAppSelector} from '@redux/hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useEnsureOwnerUserDoc} from '@modules/venues/hooks/useEnsureOwnerUserDoc';
import type {Venue} from '@/types/firestore';

/**
 * Venue gate for the shared owner bootstrap (rules need getUserRole() /
 * getUserOrgId()). Fires at most once per mount, only for a signed-in user
 * with at least one venue. The shared hook owns the profile read and never
 * overwrites an existing user document.
 */
export function useEnsureOwnerDoc(venues: Venue[] | undefined): void {
    const user = useAppSelector(selectUser);
    const ensureOwnerUserDoc = useEnsureOwnerUserDoc(user);
    const ownerDocAttempted = useRef(false);

    useEffect(() => {
        if (user?.uid && venues && venues.length > 0 && !ownerDocAttempted.current) {
            ownerDocAttempted.current = true;
            ensureOwnerUserDoc();
        }
    }, [user, venues, ensureOwnerUserDoc]);
}
