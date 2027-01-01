import {useEffect, useRef} from 'react';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseMutationResult, UseQueryResult} from '@tanstack/react-query';

import {cancelDeletion, getOrganization, requestDeletion, requestPlan, startTrial, watchOrganization} from '@/services/organizations';
import type {FirestoreServiceError} from '@/services/errors';
import type {Organization, RequestPlanInput} from '@/types/firestore';
import {useLiveQuery} from '@/hooks/liveQuery';
import {organizationKeys} from '@/hooks/queryKeys';
import {useUser} from '@/hooks/users.hooks';
import {selectUser} from '@redux/authentication/authenticationSelectors';
import {useAppSelector} from '@redux/hooks';
import {getTrialDaysLeft} from '@/utils/organizationAccess';
import {isMainOwner} from '@/utils/roleUtils';
import {getTeamLoginDomain} from '@/utils/teamLogin';

/**
 * Follows the organization document for the given id, so that a plan or a pause reaches the whole team at once.
 *
 * Returns `null` when the document does not exist — callers render the
 * fallback (never an error) for a missing organization document. Disabled when
 * `organizationId` is `undefined` or `null`, so a session without a resolved
 * organization never issues a read.
 */
export function useOrganization(
    organizationId: string | undefined | null
): UseQueryResult<Organization | null, FirestoreServiceError> {
    return useLiveQuery<Organization | null>({
        queryKey: organizationKeys.detail(organizationId!),
        read: () => getOrganization(organizationId!),
        watch: (onValue, onError) => watchOrganization(organizationId!)(onValue, onError),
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

/**
 * The organization of the main owner, who alone starts the trial and asks for a plan. `undefined` for everybody else, and
 * while it is not known.
 */
export function useOwnedOrganization(): Organization | null | undefined {
    const user = useAppSelector(selectUser);
    const {data: profile} = useUser(user?.uid);

    return useOrganization(profile?.role === 'venue_owner' && isMainOwner(profile) ? profile.organizationId : undefined).data;
}

/**
 * Begins the free days when the main owner opens the app for the first time. If that fails, `retry` or the next visit tries
 * again.
 */
export function useStartTrial(): {hasFailed: boolean; error?: Error | null; retry: () => void} {
    const organization = useOwnedOrganization();
    const queryClient = useQueryClient();
    const {mutate, isError, error} = useMutation({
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

    return {hasFailed: isError, error, retry: () => { if (waitingId) mutate(waitingId); }};
}

/** The free days left, for the main owner only. `null` for everybody else and when no trial is running. */
export function useTrialDaysLeft(): number | null {
    const organization = useOwnedOrganization();

    return organization ? getTrialDaysLeft(organization) : null;
}

/** A change the main owner makes. The organization is read again before it counts as done. */
function useOwnerChange<T extends {organizationId: string}>(mutationFn: (variables: T) => Promise<void>): UseMutationResult<void, FirestoreServiceError, T> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn,
        onSuccess: (_data, {organizationId}) => queryClient.invalidateQueries({queryKey: organizationKeys.detail(organizationId)}),
    });
}

interface RequestPlanVariables {
    organizationId: string;
    request: RequestPlanInput;
}

export function useRequestPlan(): UseMutationResult<void, FirestoreServiceError, RequestPlanVariables> {
    return useOwnerChange(({organizationId, request}) => requestPlan(organizationId, request));
}

interface RequestDeletionVariables {
    organizationId: string;
    reason: string | null;
}

export function useRequestDeletion(): UseMutationResult<void, FirestoreServiceError, RequestDeletionVariables> {
    return useOwnerChange(({organizationId, reason}) => requestDeletion(organizationId, reason));
}

export function useCancelDeletion(): UseMutationResult<void, FirestoreServiceError, {organizationId: string}> {
    return useOwnerChange(({organizationId}) => cancelDeletion(organizationId));
}
