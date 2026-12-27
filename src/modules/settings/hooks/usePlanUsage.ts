import {useFloorMapCount} from '@/hooks/floorMaps.hooks';
import {useActiveVenue} from '@/hooks/useActiveVenue';
import {useUsersByOrganization} from '@/hooks/users.hooks';
import type {PlanUsage} from '@modules/settings/types';

/** What the organization uses now of everything a plan limits. A number that isn't read yet is `undefined`. */
export function usePlanUsage(organizationId: string | undefined): PlanUsage {
    const {data: users} = useUsersByOrganization(organizationId);
    const {venues, venuesResolved} = useActiveVenue();
    const floorPlans = useFloorMapCount(venuesResolved ? venues : undefined);

    return {venues: venuesResolved ? venues.length : undefined, users: users?.length, floorPlans};
}
