import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query';
import type {UseQueryResult, UseMutationResult} from '@tanstack/react-query';

import * as activityLogService from '@/services/activityLogs';
import {FirestoreServiceError} from '@/services/errors';
import type {ActivityLog, CreateActivityLogInput} from '@/types/firestore';
import {activityLogKeys} from '@/hooks/queryKeys';

/**
 * Fetches a single activity log entry by ID.
 *
 * Returns `null` when the document does not exist.
 * Disabled when `logId` is `undefined` or `null`.
 *
 * @remarks Activity logs are append-only — documents are never updated after creation.
 */
export function useActivityLog(logId: string | undefined | null): UseQueryResult<ActivityLog | null, FirestoreServiceError> {
    return useQuery<ActivityLog | null, FirestoreServiceError>({
        queryKey: activityLogKeys.detail(logId!),
        queryFn: () => activityLogService.getActivityLog(logId!),
        enabled: !!logId,
    });
}

/**
 * Fetches all activity log entries for a given venue.
 *
 * Returns an empty array when no log entries are found.
 * Disabled when `venueId` is `undefined` or `null`.
 *
 * @remarks Activity logs are append-only — documents are never modified after creation.
 */
export function useActivityLogsByVenue(venueId: string | undefined | null): UseQueryResult<ActivityLog[], FirestoreServiceError> {
    return useQuery<ActivityLog[], FirestoreServiceError>({
        queryKey: activityLogKeys.byVenue(venueId!),
        queryFn: () => activityLogService.getActivityLogsByVenue(venueId!),
        enabled: !!venueId,
    });
}

/**
 * Fetches all activity log entries for a given organization.
 *
 * Returns an empty array when no log entries are found.
 * Disabled when `orgId` is `undefined` or `null`.
 *
 * @remarks Activity logs are append-only — documents are never modified after creation.
 */
export function useActivityLogsByOrganization(orgId: string | undefined | null): UseQueryResult<ActivityLog[], FirestoreServiceError> {
    return useQuery<ActivityLog[], FirestoreServiceError>({
        queryKey: activityLogKeys.byOrganization(orgId!),
        queryFn: () => activityLogService.getActivityLogsByOrganization(orgId!),
        enabled: !!orgId,
    });
}

/**
 * Creates a new activity log entry with auto-generated Firestore ID.
 *
 * **Append-only:** The document is never modified after creation.
 * Only `createdAt` is set (no `updatedAt`).
 *
 * Returns the newly created log entry ID.
 * Invalidates all activity log queries on success.
 */
export function useCreateActivityLog(): UseMutationResult<string, FirestoreServiceError, CreateActivityLogInput> {
    const queryClient = useQueryClient();

    return useMutation<string, FirestoreServiceError, CreateActivityLogInput>({
        mutationFn: (data: CreateActivityLogInput) => activityLogService.createActivityLog(data),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: activityLogKeys.all});
        },
    });
}

/**
 * Deletes an activity log entry by ID.
 *
 * ⚠️ **Admin cleanup only.** Activity logs are append-only by design and should
 * rarely need deletion.
 *
 * Invalidates all activity log queries on success.
 */
export function useDeleteActivityLog(): UseMutationResult<void, FirestoreServiceError, string> {
    const queryClient = useQueryClient();

    return useMutation<void, FirestoreServiceError, string>({
        mutationFn: (logId: string) => activityLogService.deleteActivityLog(logId),
        onSuccess: () => {
            queryClient.invalidateQueries({queryKey: activityLogKeys.all});
        },
    });
}
