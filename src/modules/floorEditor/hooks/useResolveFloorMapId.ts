import {useSearchParams} from 'react-router-dom';
import type {UseQueryResult} from '@tanstack/react-query';

import {useFloorMap, useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap} from '@/types/firestore';
import {useActiveVenue} from '@/hooks/useActiveVenue';

/**
 * Resolves the current event ID to a floor map ID.
 *
 * Priority:
 * 1. `?floorMap=` URL search param (overrides everything)
 */
export function useResolveFloorMapId(
    eventId: string | undefined
): UseQueryResult<FloorMap | null, FirestoreServiceError> {
    const [searchParams] = useSearchParams();
    const {id: venueId, organizationId} = useActiveVenue();
    const floorMapOverride = searchParams.get('floorMap');

    // Always call both hooks unconditionally to respect React Rules of Hooks.
    // Each hook is internally disabled when its ID argument is null/undefined.
    const floorMapResult = useFloorMap(floorMapOverride);
    const activeMapResult = useActiveFloorMap(eventId ? venueId : undefined, eventId ? organizationId : undefined);

    // floorMapOverride takes priority
    if (floorMapOverride) {
        return floorMapResult;
    }

    return activeMapResult;
}
