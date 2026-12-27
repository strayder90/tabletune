import {useQuery} from '@tanstack/react-query';
import type {UseQueryResult} from '@tanstack/react-query';

import {getOrganization} from '@/services/organizations';
import type {FirestoreServiceError} from '@/services/errors';
import type {Organization} from '@/types/firestore';
import {organizationKeys} from '@/hooks/queryKeys';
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
