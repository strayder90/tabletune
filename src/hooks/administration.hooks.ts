import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {UseMutationResult, UseQueryResult} from '@tanstack/react-query';

import {organizationKeys, paymentKeys, registrationRequestKeys, userKeys} from '@/hooks/queryKeys';
import {useLiveQuery} from '@/hooks/liveQuery';
import type {FirestoreServiceError} from '@/services/errors';
import {sendPasswordEmail} from '@/services/identityToolkit';
import {
    activatePlan,
    countOrganizationUsage,
    declinePlan,
    deleteOrganization,
    extendTrial,
    getOrganizations,
    pauseOrganization,
    resumeOrganization,
    watchOrganizations,
} from '@/services/organizations';
import type {OrganizationUsage} from '@/services/organizations';
import {getPayments, recordPayment, removePayment, watchPayments} from '@/services/payments';
import {approveRequest, declineRequest, getPendingRequests, watchPendingRequests} from '@/services/registrationRequests';
import {getOwners} from '@/services/users';
import type {AppUser, ApproveRequestInput, BillingPeriod, CustomerPayments, Organization, Payment, PlanId, RegistrationRequest} from '@/types/firestore';

/** Requests from the website that nobody has answered yet. */
export function usePendingRequests(): UseQueryResult<RegistrationRequest[], FirestoreServiceError> {
    return useLiveQuery({queryKey: registrationRequestKeys.pending, read: getPendingRequests, watch: watchPendingRequests, enabled: true});
}

export function useOrganizations(): UseQueryResult<Organization[], FirestoreServiceError> {
    return useLiveQuery({queryKey: organizationKeys.list, read: getOrganizations, watch: watchOrganizations, enabled: true});
}

/** The page says itself when it can't read them, so the other tabs go on without the window "Access denied". */
export function usePayments(): UseQueryResult<CustomerPayments[], FirestoreServiceError> {
    return useLiveQuery({queryKey: paymentKeys.all, read: getPayments, watch: watchPayments, enabled: true, meta: {showsRefusalItself: true}});
}

export function useOrganizationUsage(organizationId: string): UseQueryResult<OrganizationUsage, FirestoreServiceError> {
    return useQuery<OrganizationUsage, FirestoreServiceError>({
        queryKey: organizationKeys.usage(organizationId), queryFn: () => countOrganizationUsage(organizationId),
    });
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
    | {kind: 'activate'; plan: PlanId; period: BillingPeriod}
    | {kind: 'extend'; days: number}
    | {kind: 'declinePlan'; period: BillingPeriod | null}
    | {kind: 'pause' | 'resume' | 'delete'}
    | {kind: 'recordPayment' | 'removePayment'; payment: Payment}
    | {kind: 'sendPasswordEmail'; email: string};

function changeCustomer(organization: Organization, change: CustomerChange): Promise<void> {
    switch (change.kind) {
        case 'activate': return activatePlan(organization.id, change.plan, change.period);
        case 'extend': return extendTrial(organization, change.days);
        case 'declinePlan': return declinePlan(organization.id, change.period);
        case 'pause': return pauseOrganization(organization.id);
        case 'resume': return resumeOrganization(organization.id);
        case 'recordPayment': return recordPayment(organization, change.payment);
        case 'removePayment': return removePayment(organization.id, change.payment.id);
        case 'delete': return deleteOrganization(organization.id);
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
        onSuccess: (_data, {change}) => Promise.all([
            queryClient.invalidateQueries({queryKey: organizationKeys.all}),
            queryClient.invalidateQueries({queryKey: paymentKeys.all}),
            ...(change.kind === 'delete' ? [queryClient.invalidateQueries({queryKey: userKeys.owners})] : []),
        ]),
    });
}
