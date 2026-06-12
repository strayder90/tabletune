import {useSearchParams} from 'react-router-dom';
import type {UseQueryResult} from '@tanstack/react-query';

import {useFloorMap, useActiveFloorMap} from '@/hooks/floorMaps.hooks';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap} from '@/types/firestore';

// Stub venue ID for Phase 2 development — will be replaced by real event→venue resolution in Phase 3
const DEV_VENUE_ID = 'dev-venue-001';

/**
 * Resolves the current event ID to a floor map ID.
 *
 * Priority:
 * 1. `?floorMap=` URL search param (overrides everything)
 * 2. The active floor map for the stub venue (DEV_VENUE_ID)
 *
 * When `eventId` is undefined, no active-map query fires (both hooks disabled).
 * In Phase 3, DEV_VENUE_ID will be replaced with real venue resolution from eventId.
 */
export function useResolveFloorMapId(
    eventId: string | undefined
): UseQueryResult<FloorMap | null, FirestoreServiceError> {
    const [searchParams] = useSearchParams();
    const floorMapOverride = searchParams.get('floorMap');

    // Always call both hooks unconditionally to respect React Rules of Hooks.
    // Each hook is internally disabled when its ID argument is null/undefined.
    const floorMapResult = useFloorMap(floorMapOverride);
    const activeMapResult = useActiveFloorMap(eventId ? DEV_VENUE_ID : undefined);

    // floorMapOverride takes priority
    if (floorMapOverride) {
        return floorMapResult;
    }

    return activeMapResult;
}
