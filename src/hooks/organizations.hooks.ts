import {useEffect, useRef} from 'react';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult} from '@tanstack/react-query';

import {getOrganization, startTrial} from '@/services/organizations';
import type {FirestoreServiceError} from '@/services/errors';
import type {AppUser, Organization} from '@/types/firestore';
import {organizationKeys} from '@/hooks/queryKeys';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {getTrialDaysLeft} from '@/utils/organizationAccess';
import {isMainOwner} from '@/utils/roleUtils';
import {getTeamLoginDomain} from '@/utils/teamLogin';

/**
 * Fetches the organization document for the given id.
 *
 * Returns `null` when the document does not exist — callers render the
 * fallback (never an error) for a missing organization document. Disabled when
 * `organizationId` is `undefined` or `null`, so a session without a resolved
 * organization never issues a read.
 */
export function useOrganization(
    organizationId: string | undefined | null
): UseQueryResult<Organization | null, FirestoreServiceError> {
    return useQuery<Organization | null, FirestoreServiceError>({
        queryKey: organizationKeys.detail(organizationId!),
        queryFn: () => getOrganization(organizationId!),
        enabled: Boolean(organizationId),
    });
}

/** What comes after the @ in the logins of this organization. `loginDomain` stays undefined until it is known. */
export function useTeamLoginDomain(organizationId: string | undefined | null): {loginDomain: string | undefined; loginDomainError: boolean} {
    const {data: organization, isError} = useOrganization(organizationId);

    return {
        loginDomain: organization === undefined ? undefined : getTeamLoginDomain(organization?.slug),
        loginDomainError: isError && organization === undefined,
    };
}

/** Only the main owner starts the trial and asks for a plan, so nobody else hears about it. */
function ownedOrganizationId(profile: AppUser | null | undefined): string | undefined {
    return profile?.role === 'venue_owner' && isMainOwner(profile) ? profile.organizationId : undefined;
}

/** Begins the free days when the main owner opens the app for the first time. If that fails, the next visit tries again. */
export function useStartTrial(profile: AppUser | null | undefined): void {
    const {data: organization} = useOrganization(ownedOrganizationId(profile));
    const queryClient = useQueryClient();
    const {mutate} = useMutation({
        mutationFn: startTrial,
        // Also after a refusal: another tab may have been faster.
        onSettled: (_data, _error, id) => queryClient.invalidateQueries({queryKey: organizationKeys.detail(id)}),
    });
    const triedFor = useRef<string>(undefined);
    const waitingId = organization?.status === 'trial' && !organization.trialStartedAt && !organization.pausedAt ? organization.id : undefined;

    useEffect(() => {
        if (!waitingId || triedFor.current === waitingId) return;

        triedFor.current = waitingId;
        mutate(waitingId);
    }, [waitingId, mutate]);
}

/** The free days left, for the main owner only. `null` for everybody else and when no trial is running. */
export function useTrialDaysLeft(): number | null {
    const user = useAppSelector(selectUser);
    const {data: profile} = useUser(user?.uid);
    const {data: organization} = useOrganization(ownedOrganizationId(profile));

    return organization ? getTrialDaysLeft(organization) : null;
}
