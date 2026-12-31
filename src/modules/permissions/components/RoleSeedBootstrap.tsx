import {useEffect, useState} from 'react';
import {useIsFetching} from '@tanstack/react-query';

import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';

/** No page waits for the default roles: they are there since the first login. */
const SEED_AFTER_QUIET_MS = 2000;

function RoleSeed(): null {
    useRoleSeed();

    return null;
}

/**
 * Adds what is missing of the permission catalog and of the organization's default roles (Manager, Hostess, Staff), as soon
 * as nothing has been loading for a moment. Never by the clock alone: on a slow connection the bookings can take many
 * seconds, and a question in the middle of a long answer makes the Firestore library give that answer up.
 *
 * Mounted once under the router. Whoever signs out in the meantime starts nothing. The Roles & Permissions page seeds at once.
 */
function RoleSeedBootstrap() {
    const uid = useAppSelector(selectUser)?.uid;
    const isLoading = useIsFetching() > 0;
    const [seedFor, setSeedFor] = useState<string | null>(null);

    useEffect(() => () => setSeedFor(null), [uid]);

    useEffect(() => {
        if (!uid || isLoading) return;

        const timer = setTimeout(() => setSeedFor(uid), SEED_AFTER_QUIET_MS);

        return () => clearTimeout(timer);
    }, [uid, isLoading]);

    return uid && seedFor === uid ? <RoleSeed key={uid} /> : null;
}

export default RoleSeedBootstrap;
