import type {UseQueryResult} from '@tanstack/react-query';

import {FirestoreServiceError} from '@/services/errors';
import type {FloorMap} from '@/types/firestore';

interface AutoCreateResult {
    floorMapId: string | undefined;
    isCreating: boolean;
    isCreateError: boolean;
}

/** The active floor map of an event. A missing one is not created here any more, but by hand under Floor Maps. */
export function useAutoCreateFloorMap(
    _eventId: string | undefined,
    queryResult: Pick<UseQueryResult<FloorMap | null, FirestoreServiceError>, 'data' | 'isLoading' | 'isError'>
): AutoCreateResult {
    return {
        floorMapId: queryResult.data?.id,
        isCreating: false,
        isCreateError: false,
    };
}
