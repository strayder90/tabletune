import {useMutation, useQueries, useQuery, useQueryClient} from '@tanstack/react-query';
import type {UseMutationResult, UseQueryResult} from '@tanstack/react-query';

import {organizationKeys, paymentKeys, registrationRequestKeys, userKeys} from '@/hooks/queryKeys';
import {useLiveQuery, useLiveSources} from '@/hooks/liveQuery';
import type {FirestoreServiceError} from '@/services/errors';
import {sendPasswordEmail} from '@/services/identityToolkit';
import {
    activatePlan,
    countOrganizationUsage,
    declinePlan,
    deleteOrganization,
    extendTrial,
    getOrganizations,
    markWelcomeSent,
    pauseOrganization,
    resumeOrganization,
    watchOrganizations,
} from '@/services/organizations';
import type {OrganizationUsage} from '@/services/organizations';
import {
    getAllPayments, getPayments, getPaymentSummary, recordPayment, removePayment, watchAllPayments, watchPayments, watchPaymentSummary,
} from '@/services/payments';
import {approveRequest, declineRequest, getPendingRequests, watchPendingRequests} from '@/services/registrationRequests';
import type {ApprovedRequest} from '@/services/registrationRequests';
import {getOwners, getUser} from '@/services/users';
import type {AppUser, ApproveRequestInput, BillingPeriod, CustomerPayments, Organization, Payment, PaymentSummary, PlanId, RegistrationRequest} from '@/types/firestore';

/** Requests from the website that nobody has answered yet. */
export function usePendingRequests(): UseQueryResult<RegistrationRequest[], FirestoreServiceError> {
    return useLiveQuery({queryKey: registrationRequestKeys.pending, read: getPendingRequests, watch: watchPendingRequests, enabled: true});
}

export function useOrganizations(): UseQueryResult<Organization[], FirestoreServiceError> {
    return useLiveQuery({queryKey: organizationKeys.list, read: getOrganizations, watch: watchOrganizations, enabled: true});
}

/** Outside the hook, so that the result stays the same object until something in it changes. */
const collectLoaded = <T>(results: readonly Pick<UseQueryResult<T | null>, 'data' | 'isError'>[]) => ({
    data: results.flatMap(({data}) => data ? [data] : []), isError: results.some(({data, isError}) => isError && !data),
});

/**
 * Who owns these customers and what they paid. For the few on screen: each is kept on its own, so the list and a window
 * that opens from it share them, and thousands of others stay unread.
 */
export function useCustomerAccounts(organizations: readonly Organization[]) {
    const owners = useQueries({
        queries: organizations.map(({ownerId}) => ({queryKey: userKeys.detail(ownerId), queryFn: () => getUser(ownerId), enabled: Boolean(ownerId)})),
        combine: collectLoaded<AppUser>,
    });
    const paymentSources = useLiveSources(organizations.map(({id}) => ({
        queryKey: paymentKeys.ofCustomer(id), read: () => getPayments(id), watch: watchPayments(id), enabled: true,
    })));
    const payments = useQueries({
        // The page says itself when it can't read them, so it goes on without the window "Access denied".
        queries: paymentSources.map((source) => ({...source, meta: {showsRefusalItself: true}})),
        combine: collectLoaded<CustomerPayments>,
    });

    return {owners: owners.data, payments: payments.data, paymentsFailed: payments.isError};
}

/**
 * What every customer paid. It costs one read for each of them, so the page decides when it is worth that. Afterwards it follows the changes.
 */
export function useAllPayments(enabled: boolean): UseQueryResult<CustomerPayments[], FirestoreServiceError> {
    return useLiveQuery({
        queryKey: paymentKeys.list, read: getAllPayments, watch: watchAllPayments, enabled, meta: {showsRefusalItself: true},
    });
}

/** What all payments come to, for one read however many customers there are. `null` when only all payments together can tell. */
export function usePaymentSummary(): UseQueryResult<PaymentSummary | null, FirestoreServiceError> {
    return useLiveQuery({
        queryKey: paymentKeys.summary, read: getPaymentSummary, watch: watchPaymentSummary, enabled: true, meta: {showsRefusalItself: true},
    });
}

export function useOrganizationUsage(organizationId: string): UseQueryResult<OrganizationUsage, FirestoreServiceError> {
    return useQuery<OrganizationUsage, FirestoreServiceError>({
        queryKey: organizationKeys.usage(organizationId), queryFn: () => countOrganizationUsage(organizationId),
    });
}

/** Every owner there is, so only while somebody searches for one. */
export function useOwners(enabled: boolean): UseQueryResult<AppUser[], FirestoreServiceError> {
    return useQuery<AppUser[], FirestoreServiceError>({queryKey: userKeys.owners, queryFn: getOwners, enabled});
}

interface ApproveRequestVariables {
    request: RegistrationRequest;
    input: ApproveRequestInput;
    adminId: string;
}

export function useApproveRequest(): UseMutationResult<ApprovedRequest, FirestoreServiceError, ApproveRequestVariables> {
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

/** Takes the id of the organization. */
export function useMarkWelcomeSent(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: markWelcomeSent,
        onSuccess: () => queryClient.invalidateQueries({queryKey: organizationKeys.all}),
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
        case 'delete': return deleteOrganization(organization);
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
