import {useEffect, useState} from 'react';
import {useIsFetching, useQueryClient} from '@tanstack/react-query';

import {userKeys} from '@/hooks/queryKeys';
import {useRoleSeed} from '@/modules/permissions/hooks/useRoleSeed';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {QUIET_MS} from '@utils/idle';

function RoleSeed(): null {
    useRoleSeed();

    return null;
}

/**
 * Adds what is missing of the permission catalog and of the organization's default roles (Manager, Hostess, Staff), as soon
 * as nothing has been loading for a moment: no page waits for the default roles, which are there since the first login. Never by the clock alone: on a slow connection the bookings can take many
 * seconds, and a question in the middle of a long answer makes the Firestore library give that answer up.
 *
 * Not while the account could not be loaded: it would ask for it again, and take away the page that says so and offers Retry.
 *
 * Mounted once under the router. Whoever signs out in the meantime starts nothing. The Roles & Permissions page seeds at once.
 */
function RoleSeedBootstrap() {
    const client = useQueryClient();
    const uid = useAppSelector(selectUser)?.uid;
    const isLoading = useIsFetching() > 0;
    const [seedFor, setSeedFor] = useState<string | null>(null);

    useEffect(() => () => setSeedFor(null), [uid]);

    useEffect(() => {
        if (!uid || isLoading) return;

        const timer = setTimeout(() => {
            if (client.getQueryState(userKeys.detail(uid))?.status !== 'error') setSeedFor(uid);
        }, QUIET_MS);

        return () => clearTimeout(timer);
    }, [client, uid, isLoading]);

    return uid && seedFor === uid ? <RoleSeed key={uid} /> : null;
}

export default RoleSeedBootstrap;
