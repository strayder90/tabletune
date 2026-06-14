import {useState, useEffect, useRef} from 'react';
import type {UseQueryResult} from '@tanstack/react-query';

import {useCreateFloorMap} from '@/hooks/floorMaps.hooks';
import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap} from '@/types/firestore';

import {ROOM_WIDTH, ROOM_HEIGHT} from '../utils/gridUtils';

const DEV_VENUE_ID = 'dev-venue-001';
const DEV_ORG_ID = 'dev-org-001';

interface AutoCreateResult {
    floorMapId: string | undefined;
    isCreating: boolean;
    isCreateError: boolean;
}

/**
 * Auto-creates a default floor map when `queryResult.data` is `null`
 * (meaning no active floor map exists for the venue).
 *
 * Uses a ref to prevent double-fire in React 19 StrictMode.
 * Does not create a new floor map when one already exists.
 */
export function useAutoCreateFloorMap(
    eventId: string | undefined,
    queryResult: Pick<UseQueryResult<FloorMap | null, FirestoreServiceError>, 'data' | 'isLoading' | 'isError'>
): AutoCreateResult {
    const [autoCreatedMapId, setAutoCreatedMapId] = useState<string | undefined>(undefined);
    const hasTriggeredRef = useRef(false);
    const createFloorMap = useCreateFloorMap();

    useEffect(() => {
        if (
            !eventId ||
            queryResult.isLoading ||
            queryResult.isError ||
            hasTriggeredRef.current
        ) {
            return;
        }

        // Only auto-create when we have a definite "no data" result
        if (queryResult.data === undefined) {
            return; // Still initializing
        }

        if (queryResult.data !== null) {
            return; // Active map exists, no need to create
        }

        // No active map found — auto-create one
        hasTriggeredRef.current = true;

        createFloorMap.mutate(
            {
                venueId: DEV_VENUE_ID,
                organizationId: DEV_ORG_ID,
                name: 'Default Floor',
                activeMap: true,
                canvasWidth: ROOM_WIDTH,
                canvasHeight: ROOM_HEIGHT,
                gridStep: 24,
                backgroundColor: '#333333',
            },
            {
                onSuccess: (newMapId: string) => {
                    setAutoCreatedMapId(newMapId);
                },
            }
        );
        // createFloorMap.mutate is stable (React Query guarantees stable mutate reference),
        // so omitting from deps is safe and prevents infinite re-renders.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [eventId, queryResult.isLoading, queryResult.isError, queryResult.data]);

    return {
        floorMapId: autoCreatedMapId ?? queryResult.data?.id,
        isCreating: createFloorMap.isPending,
        isCreateError: createFloorMap.isError,
    };
}
