import {keepPreviousData, useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import type {UseMutationResult, UseQueryResult} from '@tanstack/react-query';

import {useLiveQuery} from '@/hooks/liveQuery';
import {supportMessageKeys} from '@/hooks/queryKeys';
import type {FirestoreServiceError} from '@/services/errors';
import {
    countNewSupportMessages,
    deleteSupportMessage,
    getLatestSupportMessageId,
    getSupportMessage,
    getSupportMessages,
    sendSupportMessage,
    setSupportMessageStatus,
    watchLatestSupportMessageId,
    watchSupportMessages,
} from '@/services/supportMessages';
import type {CreateSupportMessageInput, SupportMessage, SupportTopic} from '@/types/firestore';

/** For everybody who uses the app. Nobody but the admin can read a message, so there is nothing to refresh. */
export function useSendSupportMessage(): UseMutationResult<void, FirestoreServiceError, CreateSupportMessageInput> {
    return useMutation({mutationFn: sendSupportMessage});
}

// The rules are published by hand, so the messages can be refused while the other tabs of the admin work.
const meta = {showsRefusalItself: true};

/** The first messages of a topic, or of all topics: new ones, and then the newest. Only the admin may read them. */
export function useSupportMessages(topic: SupportTopic | null, count: number): UseQueryResult<SupportMessage[], FirestoreServiceError> {
    return useLiveQuery({
        queryKey: supportMessageKeys.list(topic, count),
        read: () => getSupportMessages(topic, count),
        watch: watchSupportMessages(topic, count),
        enabled: true,
        // The list stays while more of it loads, but never shows under another topic.
        placeholderData: (previous, query) => query?.queryKey[2] === topic ? previous : undefined,
        meta,
    });
}

/** One message that is not in the list, for example after a reload. */
export function useSupportMessage(messageId: string | undefined): UseQueryResult<SupportMessage | null, FirestoreServiceError> {
    return useQuery<SupportMessage | null, FirestoreServiceError>({
        queryKey: supportMessageKeys.detail(messageId!), queryFn: () => getSupportMessage(messageId!), enabled: !!messageId, meta,
    });
}

/** How many messages of each topic are new. Follows only the latest message, because following all of them would read all of them. */
export function useNewSupportCounts(): UseQueryResult<Record<SupportTopic, number>, FirestoreServiceError> {
    const {data: latestId, isError} = useLiveQuery({
        queryKey: supportMessageKeys.latest, read: getLatestSupportMessageId, watch: watchLatestSupportMessageId, enabled: true, meta,
    });

    return useQuery<Record<SupportTopic, number>, FirestoreServiceError>({
        queryKey: supportMessageKeys.counts(latestId ?? null),
        queryFn: countNewSupportMessages,
        // Without the latest message it is still worth a try, and if that fails too, the page can say so instead of waiting forever.
        enabled: latestId !== undefined || isError,
        placeholderData: keepPreviousData,
        // Something may have been answered on another device, and counting is cheap.
        staleTime: 0,
        meta,
    });
}

export type SupportMessageChange = SupportMessage['status'] | 'delete';

interface ChangeSupportMessageVariables {
    messageId: string;
    change: SupportMessageChange;
}

export function useChangeSupportMessage(): UseMutationResult<void, FirestoreServiceError, ChangeSupportMessageVariables> {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: ({messageId, change}) => (change === 'delete' ? deleteSupportMessage(messageId) : setSupportMessageStatus(messageId, change)),
        onSuccess: () => queryClient.invalidateQueries({queryKey: supportMessageKeys.all}),
    });
}
