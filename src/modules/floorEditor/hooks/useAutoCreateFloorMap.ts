import {useState, useEffect, useRef} from 'react';
import type {UseQueryResult} from '@tanstack/react-query';

import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap} from '@/types/firestore';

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
 *
 * ── Auto-creation is disabled ──
 * Floor maps are now created manually through Venue Settings.
 * The auto-create logic is preserved below for reference.
 */
export function useAutoCreateFloorMap(
    eventId: string | undefined,
    queryResult: Pick<UseQueryResult<FloorMap | null, FirestoreServiceError>, 'data' | 'isLoading' | 'isError'>
): AutoCreateResult {
    const [autoCreatedMapId] = useState<string | undefined>(undefined);
    const hasTriggeredRef = useRef(false);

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

        // ── Auto-creation is disabled ──
        // Floor maps are now created manually through Venue Settings.
        // The auto-create logic is preserved below for reference.
        //
        // hasTriggeredRef.current = true;
        //
        // createFloorMap.mutate(
        //     {
        //         venueId: getVenueId(),
        //         name: 'Default Floor',
        //         activeMap: true,
        //         canvasWidth: ROOM_WIDTH,
        //         canvasHeight: ROOM_HEIGHT,
        //         gridStep: 8,
        //         backgroundColor: '#333333',
        //     },
        //     {
        //         onSuccess: (newMapId: string) => {
        //             setAutoCreatedMapId(newMapId);
        //         },
        //     }
        // );
    }, [eventId, queryResult.isLoading, queryResult.isError, queryResult.data]);

    return {
        floorMapId: autoCreatedMapId ?? queryResult.data?.id,
        isCreating: false,
        isCreateError: false,
    };
}
