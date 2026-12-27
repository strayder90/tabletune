import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {UseMutationResult, UseQueryResult} from '@tanstack/react-query';

import {organizationKeys, registrationRequestKeys, userKeys} from '@/hooks/queryKeys';
import {useLiveQuery} from '@/hooks/liveQuery';
import type {FirestoreServiceError} from '@/services/errors';
import {sendPasswordEmail} from '@/services/identityToolkit';
import {
    activatePlan,
    declinePlan,
    extendTrial,
    getOrganizations,
    pauseOrganization,
    resumeOrganization,
    watchOrganizations,
} from '@/services/organizations';
import {approveRequest, declineRequest, getPendingRequests, watchPendingRequests} from '@/services/registrationRequests';
import {getOwners} from '@/services/users';
import type {AppUser, ApproveRequestInput, Organization, PlanId, RegistrationRequest} from '@/types/firestore';

/** Requests from the website that nobody has answered yet. */
export function usePendingRequests(): UseQueryResult<RegistrationRequest[], FirestoreServiceError> {
    return useLiveQuery({queryKey: registrationRequestKeys.pending, read: getPendingRequests, watch: watchPendingRequests, enabled: true});
}

export function useOrganizations(): UseQueryResult<Organization[], FirestoreServiceError> {
    return useLiveQuery({queryKey: organizationKeys.list, read: getOrganizations, watch: watchOrganizations, enabled: true});
}

export function useOwners(): UseQueryResult<AppUser[], FirestoreServiceError> {
    return useQuery<AppUser[], FirestoreServiceError>({queryKey: userKeys.owners, queryFn: getOwners});
}

interface ApproveRequestVariables {
    request: RegistrationRequest;
    input: ApproveRequestInput;
    adminId: string;
}

export function useApproveRequest(): UseMutationResult<{emailSent: boolean}, FirestoreServiceError, ApproveRequestVariables> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({request, input, adminId}) => approveRequest(request, input, adminId),
        onSuccess: () => {
            void queryClient.invalidateQueries({queryKey: registrationRequestKeys.pending});
            void queryClient.invalidateQueries({queryKey: organizationKeys.all});
            void queryClient.invalidateQueries({queryKey: userKeys.owners});
        },
    });
}

export function useDeclineRequest(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: declineRequest,
        onSuccess: () => queryClient.invalidateQueries({queryKey: registrationRequestKeys.pending}),
    });
}

export type CustomerChange =
    | {kind: 'activate'; plan: PlanId}
    | {kind: 'extend'; days: number}
    | {kind: 'declinePlan' | 'pause' | 'resume'}
    | {kind: 'sendPasswordEmail'; email: string};

function changeCustomer(organization: Organization, change: CustomerChange): Promise<void> {
    switch (change.kind) {
        case 'activate': return activatePlan(organization.id, change.plan);
        case 'extend': return extendTrial(organization, change.days);
        case 'declinePlan': return declinePlan(organization.id);
        case 'pause': return pauseOrganization(organization.id);
        case 'resume': return resumeOrganization(organization.id);
        case 'sendPasswordEmail': return sendPasswordEmail(change.email);
    }
}

interface ChangeCustomerVariables {
    organization: Organization;
    change: CustomerChange;
}

export function useChangeCustomer(): UseMutationResult<void, FirestoreServiceError, ChangeCustomerVariables> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({organization, change}) => changeCustomer(organization, change),
        onSuccess: () => queryClient.invalidateQueries({queryKey: organizationKeys.all}),
    });
}
